import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

describe('DesignSystemWorkbenchPage', () => {
  it('opens the modal when the reader presses Open Modal Primitive', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/__design-system']} />)

    await user.click(await screen.findByRole('button', { name: 'Open Modal Primitive' }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('closes the modal when the reader presses Close modal', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/__design-system']} />)
    await user.click(await screen.findByRole('button', { name: 'Open Modal Primitive' }))

    await user.click(await screen.findByRole('button', { name: 'Close modal' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('makes the page behind the modal reachable again once the modal is closed', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/__design-system']} />)
    await user.click(await screen.findByRole('button', { name: 'Open Modal Primitive' }))

    await user.click(await screen.findByRole('button', { name: 'Close modal' }))

    expect(screen.getAllByRole('button', { name: /^Planning/ })[0]).toBeInTheDocument()
  })
})
