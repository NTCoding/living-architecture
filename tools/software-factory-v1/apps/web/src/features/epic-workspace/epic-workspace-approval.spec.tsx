import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { requiredElement } from './__fixtures__/workspace-dom-fixtures'

const REFUSAL = 'The PRD approval checks failed.'

class RefusedStageTransitionError extends Error {
  constructor() {
    super(REFUSAL)
    this.name = 'RefusedStageTransitionError'
  }
}

async function resolveEveryThread(user: UserEvent): Promise<void> {
  for (const disclosure of screen.getAllByRole('button', { name: /^Show thread / })) {
    await user.click(disclosure)
  }
  await user.click(
    requiredElement(screen.getAllByRole('button', { name: 'Resolve' })[0], 'a Resolve button'),
  )
  for (const openThreads of [2, 1]) {
    const [resolve] = await screen.findAllByRole('button', { name: 'Resolve' })
    if (resolve === undefined) {
      throw new RangeError('No thread can be resolved.')
    }
    await user.click(resolve)
    await waitFor(() => {
      expect(screen.queryAllByRole('button', { name: 'Resolve' })).toHaveLength(openThreads - 1)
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
  it('disables APPROVE while a comment on the PRD is open', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    const approve = screen.getByRole('button', { name: 'APPROVE' })
    expect(approve).toBeDisabled()
    expect(approve).toHaveAttribute(
      'title',
      expect.stringMatching(/Resolve the .*open comments? before you approve this draft/),
    )
  })

  it('approves the PRD once every comment on it is resolved', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)
    await resolveEveryThread(user)

    await user.click(screen.getByRole('button', { name: 'APPROVE' }))

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'APPROVE' })).not.toBeInTheDocument()
    })
  })

  it('says why an approval was refused', async () => {
    const user = userEvent.setup()
    const client = await clientWithoutOpenThreads()
    vi.spyOn(client, 'transitionEpicStage').mockRejectedValueOnce(new RefusedStageTransitionError())
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await user.click(await screen.findByRole('button', { name: 'APPROVE' }))

    expect(await screen.findByText(REFUSAL)).toBeInTheDocument()
  })

  it('clears the refusal once a later approval succeeds', async () => {
    const user = userEvent.setup()
    const client = await clientWithoutOpenThreads()
    vi.spyOn(client, 'transitionEpicStage').mockRejectedValueOnce(new RefusedStageTransitionError())
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await user.click(await screen.findByRole('button', { name: 'APPROVE' }))
    await screen.findByText(REFUSAL)

    await user.click(screen.getByRole('button', { name: 'APPROVE' }))

    await waitFor(() => {
      expect(screen.queryByText(REFUSAL)).not.toBeInTheDocument()
    })
  })
})
