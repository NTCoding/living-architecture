import type { EpicSnapshot } from '@software-factory/planning-published-language'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EpicWorkspaceHeader, type EpicSwitcherItem } from './epic-workspace-header'

function epic(overrides: Partial<EpicSnapshot> = {}): EpicSnapshot {
  return {
    slug: 'software-factory-ux',
    code: 'EP-15',
    title: 'Software Factory UX',
    summary: 'Collaborative PRD workspace.',
    stage: 'prd',
    archiveState: 'active',
    githubIssueNumbers: [],
    updatedAt: '2026-11-28T10:15:00.000Z',
    ...overrides,
  }
}

const CURRENT_EPIC: EpicSwitcherItem = {
  slug: 'software-factory-ux',
  code: 'EP-15',
  title: 'Software Factory UX',
}

const EPICS: readonly EpicSwitcherItem[] = [
  CURRENT_EPIC,
  { slug: 'cross-repo-graph-linking', code: 'EP-16', title: 'Cross-Repo Graph Linking' },
  { slug: 'eclair-filters', code: 'EP-17', title: 'Éclair Filters' },
]

describe('EpicWorkspaceHeader', () => {
  it('keeps the menu of other epics closed until the reader presses the code badge', () => {
    render(<EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'EP-15' })).toHaveAttribute('aria-haspopup', 'menu')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('lists every epic but the open one when the reader presses the code badge', async () => {
    const user = userEvent.setup()
    render(<EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'EP-15' }))

    expect(
      within(screen.getByRole('menu', { name: 'Other epics' }))
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toStrictEqual(['EP-16Cross-Repo Graph Linking', 'EP-17Éclair Filters'])
  })

  it('tells assistive technology the menu is expanded once it is open', async () => {
    const user = userEvent.setup()
    render(<EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={vi.fn()} />)
    const badge = screen.getByRole('button', { name: 'EP-15' })

    await user.click(badge)

    expect(badge).toHaveAttribute('aria-expanded', 'true')
  })

  it('calls onSwitchEpic with the epic the reader picks from the menu', async () => {
    const user = userEvent.setup()
    const switchEpic = vi.fn()
    render(<EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={switchEpic} />)
    await user.click(screen.getByRole('button', { name: 'EP-15' }))

    await user.click(screen.getByRole('menuitem', { name: /Cross-Repo Graph Linking/ }))

    expect(switchEpic).toHaveBeenCalledWith('cross-repo-graph-linking')
  })

  it('closes the menu when the reader picks an epic from it', async () => {
    const user = userEvent.setup()
    render(<EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'EP-15' }))

    await user.click(screen.getByRole('menuitem', { name: /Cross-Repo Graph Linking/ }))

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('keeps the menu open when the reader presses ArrowDown', async () => {
    const user = userEvent.setup()
    render(<EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'EP-15' }))

    await user.keyboard('{ArrowDown}')

    expect(screen.getByRole('menu')).toBeInTheDocument()
  })

  it('closes the menu when the reader presses Escape', async () => {
    const user = userEvent.setup()
    render(<EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'EP-15' }))

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('closes the menu when the reader presses elsewhere on the page', async () => {
    const user = userEvent.setup()

    render(
      <div>
        <EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={vi.fn()} />
        <p>Elsewhere on the page</p>
      </div>,
    )

    await user.click(screen.getByRole('button', { name: 'EP-15' }))
    await user.click(screen.getByText('Elsewhere on the page'))

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('disables the code badge when there is no other epic to switch to', async () => {
    const user = userEvent.setup()

    render(<EpicWorkspaceHeader epic={epic()} epics={[CURRENT_EPIC]} onSwitchEpic={vi.fn()} />)

    const badge = screen.getByRole('button', { name: 'EP-15' })

    expect(badge).toBeDisabled()
    await user.click(badge)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('shows the title of the epic as a heading', () => {
    render(<EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Software Factory UX' })).toBeInTheDocument()
  })

  it('marks a shipped epic SHIPPED', () => {
    render(
      <EpicWorkspaceHeader
        epic={epic({ archiveState: 'shipped' })}
        epics={EPICS}
        onSwitchEpic={vi.fn()}
      />,
    )

    expect(screen.getByText('SHIPPED')).toBeInTheDocument()
  })
})
