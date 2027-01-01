import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { FactoryHttpError, FactoryUnreachableError } from '../../runtime/factory-http-error'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

const EPIC_SLUG = 'software-factory-ux'
const EPIC_TITLE = 'Software Factory UX'

class UnreadableWorkspaceError extends Error {
  constructor() {
    super('The workspace could not be read.')
    this.name = 'UnreadableWorkspaceError'
  }
}

describe('EpicWorkspacePage when the factory cannot answer', () => {
  it('shows that an epic is not found only when the factory answers that it is not there', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getEpicWorkspace').mockRejectedValue(
      new FactoryHttpError(404, 'epic-not-found', 'The factory holds no epic software-factory-ux.'),
    )

    render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC_SLUG}`]} />)

    expect(await screen.findByRole('heading', { name: 'Epic not found' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  }, 20_000)

  it('names the failure of the last read when four reads are refused', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getEpicWorkspace').mockRejectedValue(
      new FactoryHttpError(503, 'starting', 'The factory is still starting.'),
    )

    render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC_SLUG}`]} />)

    const alert = await screen.findByRole('alert', {}, { timeout: 15_000 })
    expect(alert).toHaveTextContent('The factory did not answer the epic workspace after 4 tries')
    expect(alert).toHaveTextContent('The factory is still starting.')
  }, 20_000)

  it('shows the epic when the person tries again once the factory answers again', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const readWorkspace = vi
      .spyOn(client, 'getEpicWorkspace')
      .mockRejectedValue(new FactoryHttpError(503, 'starting', 'The factory is still starting.'))
    render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC_SLUG}`]} />)
    await screen.findByRole('alert', {}, { timeout: 15_000 })
    readWorkspace.mockRestore()

    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: EPIC_TITLE })).toBeInTheDocument()
  }, 20_000)

  it('names the failure after one read when the read failed for a reason a retry cannot fix', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const readWorkspace = vi
      .spyOn(client, 'getEpicWorkspace')
      .mockRejectedValueOnce(new UnreadableWorkspaceError())

    render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC_SLUG}`]} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('The workspace could not be read.')
    expect(readWorkspace).toHaveBeenCalledTimes(1)
  })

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
