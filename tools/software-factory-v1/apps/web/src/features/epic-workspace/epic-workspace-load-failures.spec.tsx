import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FactoryHttpError, FactoryUnreachableError } from '../../runtime/http-factory-parsers'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

const EPIC_SLUG = 'software-factory-ux'
const EPIC_TITLE = 'Software Factory UX'

function createMemoryStorage(): KeyValueStorage {
  const entries = new Map<string, string>()
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value)
    },
    removeItem: (key) => {
      entries.delete(key)
    },
  }
}

describe('EpicWorkspacePage when the factory cannot answer', () => {
  it('says an epic is not found only when the factory answers that it is not there', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getEpicWorkspace').mockRejectedValue(
      new FactoryHttpError(404, 'epic-not-found', 'The factory holds no epic software-factory-ux.'),
    )

    render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC_SLUG}`]} />)

    expect(await screen.findByRole('heading', { name: 'Epic not found' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  }, 20_000)

  it('names the failure when every read is refused and recovers when a retry is answered', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const readWorkspace = vi
      .spyOn(client, 'getEpicWorkspace')
      .mockRejectedValue(new FactoryHttpError(503, 'starting', 'The factory is still starting.'))

    render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC_SLUG}`]} />)

    const alert = await screen.findByRole('alert', {}, { timeout: 15_000 })
    expect(alert).toHaveTextContent('The factory did not answer the epic workspace after 4 tries')
    expect(alert).toHaveTextContent('The factory is still starting.')

    readWorkspace.mockRestore()
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByRole('heading', { name: EPIC_TITLE })).toBeInTheDocument()
  }, 20_000)

  it('loads the workspace with no error when the factory answers on the fourth read', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const readWorkspace = client.getEpicWorkspace.bind(client)
    const readAttempts = vi
      .spyOn(client, 'getEpicWorkspace')
      .mockRejectedValueOnce(new FactoryUnreachableError('fetch failed'))
      .mockRejectedValueOnce(new FactoryUnreachableError('fetch failed'))
      .mockRejectedValueOnce(new FactoryUnreachableError('fetch failed'))
      .mockImplementation(readWorkspace)

    render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC_SLUG}`]} />)

    expect(
      await screen.findByRole('heading', { name: EPIC_TITLE }, { timeout: 15_000 }),
    ).toBeInTheDocument()
    expect(readAttempts).toHaveBeenCalledTimes(4)
    expect(screen.queryByRole('alert')).toBeNull()
  }, 20_000)

  it('names the failure without a reason when the factory rejects without an error', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getEpicWorkspace').mockRejectedValue('the factory said no')

    render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC_SLUG}`]} />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The factory did not answer the epic workspace after 4 tries.')
    expect(screen.queryByRole('heading', { name: 'Epic not found' })).toBeNull()
  })
})
