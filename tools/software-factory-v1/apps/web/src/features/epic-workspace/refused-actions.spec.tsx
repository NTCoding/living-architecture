import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { revealThread } from './__fixtures__/workspace-dom-fixtures'

const REFUSAL = 'This epic changed at the same moment, so the change was not applied.'

class RefusedChangeError extends Error {
  constructor() {
    super(REFUSAL)
    this.name = 'RefusedChangeError'
  }
}

async function openThread(client: LocalFactoryClient): Promise<HTMLElement> {
  render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
  const card = await screen.findByTestId('thread-card-T-01')
  await revealThread(userEvent.setup(), 'T-01')
  return card
}

async function sendReply(card: HTMLElement): Promise<void> {
  await userEvent.type(screen.getByLabelText('Your reply'), 'Keep the ruler.')
  await userEvent.click(within(card).getByRole('button', { name: 'Reply' }))
}

afterEach(cleanup)

describe('EpicWorkspacePage when the factory refuses an action', () => {
  it('shows why a reply was refused', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'replyToCommentThread').mockRejectedValueOnce(new RefusedChangeError())
    const card = await openThread(client)

    await sendReply(card)

    expect(await screen.findByRole('alert')).toHaveTextContent(REFUSAL)
  })

  it('keeps the words of a refused reply in the reply box', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'replyToCommentThread').mockRejectedValueOnce(new RefusedChangeError())
    const card = await openThread(client)

    await sendReply(card)

    await screen.findByRole('alert')
    expect(screen.getByLabelText('Your reply')).toHaveValue('Keep the ruler.')
  })

  it('clears the refusal once the reply is accepted', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'replyToCommentThread').mockRejectedValueOnce(new RefusedChangeError())
    const card = await openThread(client)
    await sendReply(card)
    await screen.findByRole('alert')

    await userEvent.click(within(card).getByRole('button', { name: 'Reply' }))

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull()
    })
  })

  it('empties the reply box once the reply is accepted', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'replyToCommentThread').mockRejectedValueOnce(new RefusedChangeError())
    const card = await openThread(client)
    await sendReply(card)
    await screen.findByRole('alert')

    await userEvent.click(within(card).getByRole('button', { name: 'Reply' }))

    await waitFor(() => {
      expect(screen.getByLabelText('Your reply')).toHaveValue('')
    })
  })

  it('shows why a comment could not be resolved', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'resolveCommentThread').mockRejectedValueOnce(new RefusedChangeError())
    const card = await openThread(client)

    await user.click(within(card).getByRole('button', { name: 'Resolve' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(REFUSAL)
  })

  it('shows no alert when the factory refuses to mark an opened comment as read', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const marked = vi
      .spyOn(client, 'markCommentThreadRead')
      .mockRejectedValue(new RefusedChangeError())
    await openThread(client)

    await waitFor(() => {
      expect(marked).toHaveBeenCalledWith({ epicSlug: 'software-factory-ux', threadId: 'T-01' })
    })
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
