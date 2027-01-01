import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { subscribedFactoryClient } from '../../shell/__fixtures__/subscribed-factory-client'
import { FactoryApp } from '../../shell/app'
import { proseEditorHost } from './__fixtures__/prose-editor-selection'

const SEND_MY_EDITS = 'Send my edits to the agent'
const AGENT_IS_READING = 'The agent is reading your edits'

interface HeldWorkspaceLoad {
  readonly waiting: Promise<void>
  readonly release: () => void
}

function createHeldWorkspaceLoad(): HeldWorkspaceLoad {
  const handle: { release: () => void } = { release: () => undefined }
  const waiting = new Promise<void>((resolve) => {
    handle.release = () => {
      resolve()
    }
  })
  return { waiting, release: handle.release }
}

interface HeldNotify {
  readonly notifyCallCount: () => number
  readonly release: () => void
}

function holdWorkspaceLoadsAfterNotify(client: LocalFactoryClient): HeldNotify {
  const notifyAgent = vi.spyOn(client, 'notifyAgent')
  const heldLoad = createHeldWorkspaceLoad()
  const readWorkspace = client.getEpicWorkspace.bind(client)
  vi.spyOn(client, 'getEpicWorkspace').mockImplementation(async (slug) => {
    if (notifyAgent.mock.calls.length > 0) {
      await heldLoad.waiting
    }
    return readWorkspace(slug)
  })
  return { notifyCallCount: () => notifyAgent.mock.calls.length, release: heldLoad.release }
}

async function editTheDraft(user: UserEvent): Promise<void> {
  await screen.findByTestId('thread-card-T-01')
  proseEditorHost().focus()
  await user.keyboard('Edited ')
}

describe('FactoryApp document sync control', () => {
  it('offers nothing to send while the agent has read every edit', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByTestId('thread-card-T-01')
    expect(screen.queryByRole('button', { name: SEND_MY_EDITS })).not.toBeInTheDocument()
    expect(screen.queryByText(AGENT_IS_READING)).not.toBeInTheDocument()
  })

  it('offers to send the edits once the person edits the draft', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await editTheDraft(user)

    expect(await screen.findByRole('button', { name: SEND_MY_EDITS })).toBeEnabled()
  })

  it('still offers to send the edits after they are saved', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const writeDocument = vi.spyOn(client, 'writeDocument')
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await editTheDraft(user)

    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })
    expect(await screen.findByRole('button', { name: SEND_MY_EDITS })).toBeEnabled()
  })

  it('asks the agent to read the stage when the person sends the edits', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const notifyAgent = vi.spyOn(client, 'notifyAgent')
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await editTheDraft(user)

    await user.click(await screen.findByRole('button', { name: SEND_MY_EDITS }))

    await waitFor(() => {
      expect(notifyAgent).toHaveBeenCalledWith({ epicSlug: 'software-factory-ux', stage: 'prd' })
    })
  })

  it('shows that the agent reads the edits once the workspace reports the request', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await editTheDraft(user)

    await user.click(await screen.findByRole('button', { name: SEND_MY_EDITS }))

    expect(await screen.findByText(AGENT_IS_READING)).toBeInTheDocument()
  })

  it('says that the edits wait when no agent is connected', async () => {
    const user = userEvent.setup()
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      {
        runtimeMode: 'bff',
        runtimeReport: {
          environment: 'repository',
          readOnly: false,
          agentMode: 'connected',
          agentLastSeenAt: null,
        },
      },
    )
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await editTheDraft(user)

    await user.click(await screen.findByRole('button', { name: SEND_MY_EDITS }))

    expect(await screen.findByText('Your edits wait for an agent')).toBeInTheDocument()
    expect(screen.queryByText(AGENT_IS_READING)).not.toBeInTheDocument()
  })

  it('offers to send the edits until the workspace reports the request', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const heldNotify = holdWorkspaceLoadsAfterNotify(client)
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await editTheDraft(user)

    await user.click(await screen.findByRole('button', { name: SEND_MY_EDITS }))

    await waitFor(() => {
      expect(heldNotify.notifyCallCount()).toBe(1)
    })
    expect(await screen.findByRole('button', { name: SEND_MY_EDITS })).toBeEnabled()
  })

  it('shows that the agent reads the edits after a slow workspace load reports the request', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const heldNotify = holdWorkspaceLoadsAfterNotify(client)
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await editTheDraft(user)
    await user.click(await screen.findByRole('button', { name: SEND_MY_EDITS }))
    await waitFor(() => {
      expect(heldNotify.notifyCallCount()).toBe(1)
    })

    heldNotify.release()

    expect(await screen.findByText(AGENT_IS_READING)).toBeInTheDocument()
  })

  it('does not ask the agent again while the first request is still in flight', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const heldNotify = holdWorkspaceLoadsAfterNotify(client)
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await editTheDraft(user)
    await user.click(await screen.findByRole('button', { name: SEND_MY_EDITS }))
    await waitFor(() => {
      expect(heldNotify.notifyCallCount()).toBe(1)
    })

    await user.click(await screen.findByRole('button', { name: SEND_MY_EDITS }))

    expect(heldNotify.notifyCallCount()).toBe(1)
    expect(await screen.findByRole('button', { name: SEND_MY_EDITS })).toBeEnabled()
  })

  it('shows that the agent reads the edits after they were sent twice', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const heldNotify = holdWorkspaceLoadsAfterNotify(client)
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await editTheDraft(user)
    await user.click(await screen.findByRole('button', { name: SEND_MY_EDITS }))
    await waitFor(() => {
      expect(heldNotify.notifyCallCount()).toBe(1)
    })
    await user.click(await screen.findByRole('button', { name: SEND_MY_EDITS }))

    heldNotify.release()

    expect(await screen.findByText(AGENT_IS_READING)).toBeInTheDocument()
  })
})
