import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

const REFUSAL = 'This epic changed at the same moment, so the change was not applied.'

class RefusedChangeError extends Error {
  constructor() {
    super(REFUSAL)
    this.name = 'RefusedChangeError'
  }
}

function createMemoryStorage(): KeyValueStorage {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    },
    removeItem: (key) => {
      values.delete(key)
    },
  }
}

async function openThread(client: LocalFactoryClient): Promise<HTMLElement> {
  render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Show thread T-01' }))
  return screen.getByTestId('thread-card-T-01')
}

afterEach(cleanup)

describe('An action the factory refuses', () => {
  it('says why a reply was refused, keeps the words and clears the notice once it lands', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'replyToCommentThread').mockRejectedValueOnce(new RefusedChangeError())
    const card = await openThread(client)

    await user.type(screen.getByLabelText('Reply to T-01'), 'Keep the ruler.')
    await user.click(within(card).getByRole('button', { name: 'Reply' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(REFUSAL)
    expect(screen.getByLabelText('Reply to T-01')).toHaveValue('Keep the ruler.')

    await user.click(within(card).getByRole('button', { name: 'Reply' }))
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull()
    })
    expect(screen.getByLabelText('Reply to T-01')).toHaveValue('')
  })

  it('says why a comment could not be resolved', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'resolveCommentThread').mockRejectedValueOnce(new RefusedChangeError())
    const card = await openThread(client)

    await user.click(within(card).getByRole('button', { name: 'Resolve' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(REFUSAL)
  })

  it('stays quiet when only the read mark of an opened comment was refused', async () => {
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
