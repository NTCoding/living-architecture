import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

describe('DesignSystemWorkbenchPage', () => {
  it('opens the dialog when the person presses Open a dialog', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/__design-system']} />)

    await user.click(await screen.findByRole('button', { name: 'Open a dialog' }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('closes the modal when the person presses Close', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/__design-system']} />)
    await user.click(await screen.findByRole('button', { name: 'Open a dialog' }))

    await user.click(await screen.findByText('Close'))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('makes the page behind the modal reachable again once the modal is closed', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/__design-system']} />)
    await user.click(await screen.findByRole('button', { name: 'Open a dialog' }))

    await user.click(await screen.findByText('Close'))

    expect(screen.getAllByRole('button', { name: /^Planning/ })[0]).toBeInTheDocument()
  })
})
