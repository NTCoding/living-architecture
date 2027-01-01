import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { FactoryClientProvider } from '../../runtime/factory-context'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { NewEpicDialog, type NewEpicDialogProps } from './new-epic-dialog'

class EpicRefusedError extends Error {
  constructor() {
    super('This title is taken.')
    this.name = 'EpicRefusedError'
  }
}

function renderDialog(client: LocalFactoryClient): NewEpicDialogProps {
  const onClose = vi.fn<NewEpicDialogProps['onClose']>()
  const onCreated = vi.fn<NewEpicDialogProps['onCreated']>()
  render(
    <FactoryClientProvider client={client}>
      <NewEpicDialog onClose={onClose} onCreated={onCreated} />
    </FactoryClientProvider>,
  )
  return { onClose, onCreated }
}

describe('NewEpicDialog', () => {
  it('creates the epic without the spaces around its title and summary', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const createEpic = vi.spyOn(client, 'createEpic')
    const { onCreated } = renderDialog(client)
    await user.type(screen.getByLabelText('Title'), '  Faster checks ')
    await user.type(screen.getByLabelText('Summary'), ' Check less. ')

    await user.click(screen.getByRole('button', { name: 'Create the epic' }))

    expect(createEpic).toHaveBeenCalledExactlyOnceWith({
      title: 'Faster checks',
      summary: 'Check less.',
    })
    expect(onCreated).toHaveBeenCalledExactlyOnceWith('faster-checks')
  })

  it('creates nothing when the summary is only spaces', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const createEpic = vi.spyOn(client, 'createEpic')
    renderDialog(client)
    await user.type(screen.getByLabelText('Title'), 'Faster checks')
    await user.type(screen.getByLabelText('Summary'), '   ')

    await user.click(screen.getByRole('button', { name: 'Create the epic' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Write a title and a summary first.')
    expect(createEpic).not.toHaveBeenCalled()
  })

  it.each([
    { failure: new EpicRefusedError(), reason: 'This title is taken.' },
    { failure: 'no reason', reason: 'The factory gave no reason.' },
  ])('lets the person try again after “$reason”', async ({ failure, reason }) => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'createEpic').mockRejectedValue(failure)
    renderDialog(client)
    await user.type(screen.getByLabelText('Title'), 'Faster checks')
    await user.type(screen.getByLabelText('Summary'), 'Check less.')

    await user.click(screen.getByRole('button', { name: 'Create the epic' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(reason)
    expect(screen.getByRole('button', { name: 'Create the epic' })).toBeEnabled()
  })

  it('can’t create the epic twice while the factory works on it', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'createEpic').mockReturnValue(new Promise(() => undefined))
    renderDialog(client)
    await user.type(screen.getByLabelText('Title'), 'Faster checks')
    await user.type(screen.getByLabelText('Summary'), 'Check less.')

    await user.click(screen.getByRole('button', { name: 'Create the epic' }))

    expect(await screen.findByRole('button', { name: 'Creating…' })).toBeDisabled()
  })

  it.each(['Cancel', 'Close'])('closes when the person presses %s', async (name) => {
    const user = userEvent.setup()
    const { onClose } = renderDialog(new LocalFactoryClient({ storage: createMemoryStorage() }))

    await user.click(screen.getByRole('button', { name }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
