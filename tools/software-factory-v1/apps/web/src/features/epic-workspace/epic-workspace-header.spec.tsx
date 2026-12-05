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
  it('opens epic switcher menu listing only non-current epics from badge click', async () => {
    const user = userEvent.setup()

    render(<EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={() => {}} />)

    const badge = screen.getByRole('button', { name: 'EP-15' })

    expect(badge).toHaveAttribute('aria-haspopup', 'menu')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()

    await user.click(badge)

    const menu = screen.getByRole('menu', { name: 'Other epics' })

    expect(badge).toHaveAttribute('aria-expanded', 'true')
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toStrictEqual(['EP-16Cross-Repo Graph Linking', 'EP-17Éclair Filters'])
  })

  it('invokes onSwitchEpic closing switcher menu when an epic menuitem is clicked', async () => {
    const user = userEvent.setup()
    const switchEpic = vi.fn()

    render(<EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={switchEpic} />)

    await user.click(screen.getByRole('button', { name: 'EP-15' }))
    await user.click(screen.getByRole('menuitem', { name: /Cross-Repo Graph Linking/ }))

    expect(switchEpic).toHaveBeenCalledWith('cross-repo-graph-linking')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('keeps switcher menu open on ArrowDown while closing it on Escape', async () => {
    const user = userEvent.setup()

    render(<EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={() => {}} />)

    await user.click(screen.getByRole('button', { name: 'EP-15' }))
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menu')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('closes the menu when the reader presses elsewhere on the page', async () => {
    const user = userEvent.setup()

    render(
      <div>
        <EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={() => {}} />
        <p>Elsewhere on the page</p>
      </div>,
    )

    await user.click(screen.getByRole('button', { name: 'EP-15' }))
    await user.click(screen.getByText('Elsewhere on the page'))

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('keeps the code quiet when there is no other epic to switch to', async () => {
    const user = userEvent.setup()

    render(
      <EpicWorkspaceHeader epic={epic()} epics={[CURRENT_EPIC]} onSwitchEpic={() => {}} />,
    )

    const badge = screen.getByRole('button', { name: 'EP-15' })

    expect(badge).toBeDisabled()
    await user.click(badge)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('keeps the epic title as plain text beside the badge', () => {
    render(<EpicWorkspaceHeader epic={epic()} epics={EPICS} onSwitchEpic={() => {}} />)

    expect(screen.getByRole('heading', { name: 'Software Factory UX' })).toBeInTheDocument()
  })

  it('marks a shipped epic', () => {
    render(
      <EpicWorkspaceHeader
        epic={epic({ archiveState: 'shipped' })}
        epics={EPICS}
        onSwitchEpic={() => {}}
      />,
    )

    expect(screen.getByText('SHIPPED')).toBeInTheDocument()
  })
})
