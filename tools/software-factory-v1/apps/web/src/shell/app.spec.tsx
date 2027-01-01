import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createMemoryStorage } from '../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../runtime/local-factory-client'
import { FactoryApp } from './app'

describe('FactoryApp', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('says “Page not found” when nothing lives at the address', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/no-such-page']} />)

    expect(await screen.findByText('Page not found')).toBeInTheDocument()
  })

  it('keeps the menu when nothing lives at the address', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/no-such-page']} />)

    await screen.findByText('Page not found')
    expect(screen.getByRole('navigation', { name: 'Main menu' })).toBeInTheDocument()
  })

  it('opens the design system at /__design-system', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/__design-system']} />)

    expect(await screen.findByText('Design system')).toBeInTheDocument()
  })

  it.each([
    { item: /^Planning/, heading: 'Planning' },
    { item: /^In progress/, heading: 'In progress' },
    { item: /^Shipped/, heading: 'Shipped' },
    { item: /^Inbox/, heading: 'Inbox' },
  ])('opens “$heading” when the person presses its item in the menu', async ({ item, heading }) => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(await screen.findByRole('button', { name: item }))

    expect(await screen.findByRole('heading', { name: heading, level: 1 })).toBeInTheDocument()
  })

  it('opens every epic when the person presses All epics in the menu', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/planning']} />)

    await user.click(await screen.findByRole('button', { name: /^All epics/ }))

    expect(await screen.findByRole('region', { name: 'Backlog' })).toBeInTheDocument()
  })

  it('puts the examples back when the person presses Reset the examples', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const resetDemoData = vi.spyOn(client, 'resetDemoData')
    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(await screen.findByRole('button', { name: 'Reset the examples' }))

    expect(resetDemoData).toHaveBeenCalledTimes(1)
  })

  it('shows the pages in the menu before the factory has answered', () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard').mockReturnValue(new Promise(() => undefined))

    render(<FactoryApp client={client} initialEntries={['/planning']} />)

    expect(screen.getByRole('navigation', { name: 'Main menu' })).toHaveTextContent(
      /^All epicsPlanningIn progressShipped$/,
    )
  })

  it('hides the menu when the person presses Show or hide the menu', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(screen.getByRole('button', { name: 'Show or hide the menu' }))

    expect(screen.queryByRole('navigation', { name: 'Main menu' })).not.toBeInTheDocument()
  })

  it('leads back to the epic that was opened last', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/eclair-filters']} />)
    await screen.findByRole('heading', { name: 'Éclair Filters', level: 1 })

    await user.click(screen.getByRole('button', { name: /^All epics/ }))
    await screen.findByRole('region', { name: 'Backlog' })
    const menu = screen.getByRole('navigation', { name: 'Main menu' })
    await user.click(within(menu).getByRole('button', { name: 'Éclair Filters' }))

    expect(await screen.findByRole('heading', { name: 'Éclair Filters', level: 1 })).toBeVisible()
  })

  it('offers the epic on the page as the open epic', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/eclair-filters']} />)

    expect(await screen.findByRole('heading', { name: 'Open epic' })).toBeVisible()
  })

  it('offers no epic in the menu when the opened one is on no board', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/epic-that-left-the-board']} />)

    await screen.findByRole('button', { name: /^Inbox \([1-9]/ })
    expect(screen.queryByRole('heading', { name: 'Open epic' })).not.toBeInTheDocument()
  })

  it('says “Epic not found” rather than a load failure for an epic the factory does not know', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/epic-that-left-the-board']} />)

    expect(await screen.findByRole('heading', { name: 'Epic not found' })).toBeInTheDocument()
    expect(screen.queryByText('The epic did not load')).toBeNull()
  })

  it('opens the page at the address of the browser', async () => {
    const earlierAddress = window.location.href
    onTestFinished(() => {
      window.history.replaceState({}, '', earlierAddress)
    })
    window.history.replaceState({}, '', '/shipped')

    render(<FactoryApp client={new LocalFactoryClient({ storage: createMemoryStorage() })} />)

    expect(await screen.findByRole('heading', { name: 'Shipped' })).toBeVisible()
  })
})
