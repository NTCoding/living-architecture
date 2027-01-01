import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { revealThread, threadCard } from './__fixtures__/workspace-dom-fixtures'

const REFUSAL = 'The PRD approval checks failed.'

class RefusedStageTransitionError extends Error {
  constructor() {
    super(REFUSAL)
    this.name = 'RefusedStageTransitionError'
  }
}

async function resolveEveryThread(user: UserEvent): Promise<void> {
  for (const threadId of ['T-01', 'T-02']) {
    await revealThread(user, threadId)
    await user.click(await threadCard(threadId).findByRole('button', { name: 'Resolve' }))
    await waitFor(() => {
      expect(screen.queryByTestId(`thread-card-${threadId}`)).not.toBeInTheDocument()
    })
  }
}

async function clientWithoutOpenThreads(): Promise<LocalFactoryClient> {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  const workspace = await client.getEpicWorkspace('software-factory-ux')
  for (const thread of workspace.threads.filter((candidate) => candidate.status === 'open')) {
    await client.resolveCommentThread({ epicSlug: workspace.epic.slug, threadId: thread.id })
  }
  return client
}

describe('FactoryApp epic workspace approval', () => {
  it('disables Approve while a comment on the PRD is open', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByTestId('thread-card-T-01')
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
    expect(
      screen.getByText('There are 2 open comments. Resolve them before you approve.'),
    ).toBeInTheDocument()
  })

  it('approves the PRD and shows the next stage once every comment is resolved', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByTestId('thread-card-T-01')
    await resolveEveryThread(user)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: 'Approve' }))

    expect(
      await screen.findByRole('heading', { name: /^Technical Architecture:/ }),
    ).toBeInTheDocument()
  })

  it('shows why an approval was refused', async () => {
    const user = userEvent.setup()
    const client = await clientWithoutOpenThreads()
    vi.spyOn(client, 'transitionEpicStage').mockRejectedValueOnce(new RefusedStageTransitionError())
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await user.click(await screen.findByRole('button', { name: 'Approve' }))

    expect(await screen.findByText(REFUSAL)).toBeInTheDocument()
  })

  it('clears the refusal once a later approval succeeds', async () => {
    const user = userEvent.setup()
    const client = await clientWithoutOpenThreads()
    vi.spyOn(client, 'transitionEpicStage').mockRejectedValueOnce(new RefusedStageTransitionError())
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await user.click(await screen.findByRole('button', { name: 'Approve' }))
    await screen.findByText(REFUSAL)

    await user.click(screen.getByRole('button', { name: 'Approve' }))

    await waitFor(() => {
      expect(screen.queryByText(REFUSAL)).not.toBeInTheDocument()
    })
  })
})
