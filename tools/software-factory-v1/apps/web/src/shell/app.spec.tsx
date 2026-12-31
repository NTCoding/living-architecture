import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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

  it('keeps the navigation rail when nothing lives at the address', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/no-such-page']} />)

    await screen.findByText('Page not found')
    expect(screen.getByLabelText('Primary work layers')).toBeInTheDocument()
  })

  it('opens the design system workbench at /__design-system', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/__design-system']} />)

    expect(await screen.findByText('Living CAD Component Workbench')).toBeInTheDocument()
  })

  it.each([
    { item: 'Planning', heading: 'Planning Board' },
    { item: 'In Progress', heading: 'In Progress' },
    { item: 'Shipped', heading: 'Shipped Epics' },
    { item: 'Inbox', heading: 'Items Waiting on You' },
  ])('opens “$heading” when the reader presses $item in the rail', async ({ item, heading }) => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(await screen.findByRole('button', { name: new RegExp(`^${item}`) }))

    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
  })

  it('opens the most recently updated epic when no epic was opened yet', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(await screen.findByRole('button', { name: /^Epic Workspace/ }))

    expect(
      await screen.findByRole('heading', { name: 'Extraction Workflows V1' }),
    ).toBeInTheDocument()
  })

  it('opens the All Epics board when the reader presses All Epics in the rail', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/planning']} />)

    await user.click(await screen.findByRole('button', { name: /^All Epics/ }))

    expect(await screen.findByText('01 · Planning')).toBeInTheDocument()
  })

  it('resets the demo data when the reader presses RESET DEMO DATA', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const resetDemoData = vi.spyOn(client, 'resetDemoData')
    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(await screen.findByRole('button', { name: /RESET DEMO DATA/ }))

    expect(resetDemoData).toHaveBeenCalledTimes(1)
  })

  it('offers no Collapse navigation rail button in the rail', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    await screen.findByText('Software Factory UX')
    expect(screen.queryByRole('button', { name: 'Collapse navigation rail' })).toBeNull()
  })

  it('claims no numbers in the menu before the factory has answered', () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard').mockReturnValue(new Promise(() => undefined))

    const { container } = render(<FactoryApp client={client} initialEntries={['/planning']} />)

    const menu = within(container).getByLabelText('Primary work layers')
    expect(menu).toHaveTextContent('Epic Workspace')
    expect(menu).not.toHaveTextContent('NO EPICS')
    expect(menu).not.toHaveTextContent('0')
  })

  it('hides the navigation rail when the reader presses Toggle navigation rail', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    const [toggleButton] = screen.getAllByRole('button', { name: 'Toggle navigation rail' })
    await user.click(toggleButton ?? screen.getByRole('button', { name: 'Toggle navigation rail' }))

    expect(screen.queryByRole('complementary', { name: 'Primary work layers' })).toBeNull()
  })

  it('opens the epic that was opened last when the reader presses Epic Workspace in the rail', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/eclair-filters']} />)
    expect(await screen.findByRole('heading', { name: 'Éclair Filters' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^All Epics/ }))
    await user.click(await screen.findByRole('button', { name: /^Epic Workspace/ }))

    expect(await screen.findByRole('heading', { name: 'Éclair Filters' })).toBeInTheDocument()
  })

  it('opens the most recently updated epic when the epic opened last left the board', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/phase-11-metadata-extraction']} />)
    expect(
      await screen.findByRole('heading', { name: 'Phase 11 · Metadata Extraction' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^All Epics/ }))
    await user.click(await screen.findByRole('button', { name: /^Epic Workspace/ }))

    expect(
      await screen.findByRole('heading', { name: 'Extraction Workflows V1' }),
    ).toBeInTheDocument()
  })

  it('offers no Epic Workspace button in the rail when the factory has no epic', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard').mockResolvedValue({
      planning: [],
      backlog: [],
      inProgress: [],
    })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('NO EPICS')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Epic Workspace/ })).toBeNull()
  })

  it('says “Epic not found” rather than a load failure for an epic the factory does not know', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/epic-that-left-the-board']} />)

    expect(await screen.findByRole('heading', { name: 'Epic not found' })).toBeInTheDocument()
    expect(screen.queryByText('Epic workspace failed to load')).toBeNull()
  })
})
