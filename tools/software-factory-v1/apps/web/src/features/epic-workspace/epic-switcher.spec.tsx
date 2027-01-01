import type { EpicSnapshot } from '@software-factory/planning-published-language'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EpicSwitcher, type EpicSwitcherItem } from './epic-switcher'

const EPIC: EpicSnapshot = {
  slug: 'invoice-export',
  code: 'EP-01',
  title: 'Invoice Export',
  summary: 'Export every invoice.',
  stage: 'prd',
  archiveState: 'active',
  githubIssueNumbers: [],
  updatedAt: '2026-11-28T10:15:00.000Z',
}

const OTHER_EPICS: readonly EpicSwitcherItem[] = [
  { slug: 'payment-reminders', code: 'EP-02', title: 'Payment Reminders' },
  { slug: 'refund-flow', code: 'EP-03', title: 'Refund Flow' },
]

function renderSwitcher(
  epics: readonly EpicSwitcherItem[] = [EPIC, ...OTHER_EPICS],
): ReturnType<typeof vi.fn> {
  const onSwitchEpic = vi.fn()
  render(
    <>
      <EpicSwitcher epic={EPIC} epics={epics} onSwitchEpic={onSwitchEpic} />
      <p>The rest of the page</p>
    </>,
  )
  return onSwitchEpic
}

async function openMenu(): Promise<HTMLElement> {
  await userEvent.click(screen.getByRole('button', { name: 'Switch epic' }))
  return screen.getByRole('menu', { name: 'Other epics' })
}

describe('EpicSwitcher', () => {
  it('lists every epic except the one on the page', async () => {
    renderSwitcher()

    await openMenu()

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toStrictEqual([
      'Payment Reminders',
      'Refund Flow',
    ])
  })

  it('opens the epic that the person picks', async () => {
    const onSwitchEpic = renderSwitcher()
    const menu = await openMenu()

    await userEvent.click(screen.getByRole('menuitem', { name: 'Refund Flow' }))

    expect(onSwitchEpic).toHaveBeenCalledWith('refund-flow')
    expect(menu).not.toBeInTheDocument()
  })

  it('closes the menu when the person presses Escape', async () => {
    renderSwitcher()
    const menu = await openMenu()

    await userEvent.keyboard('{Escape}')

    expect(menu).not.toBeInTheDocument()
  })

  it('keeps the menu open when the person presses another key', async () => {
    renderSwitcher()
    const menu = await openMenu()

    await userEvent.keyboard('a')

    expect(menu).toBeInTheDocument()
  })

  it('closes the menu when the person clicks beside it', async () => {
    const onSwitchEpic = renderSwitcher()
    const menu = await openMenu()

    await userEvent.click(screen.getByText('The rest of the page'))

    expect(menu).not.toBeInTheDocument()
    expect(onSwitchEpic).not.toHaveBeenCalled()
  })

  it('shows no button while there is no other epic', () => {
    renderSwitcher([EPIC])

    expect(screen.queryByRole('button', { name: 'Switch epic' })).not.toBeInTheDocument()
  })
})
