import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MainMenu, type MainMenuItem } from './index'

function menuItem(overrides: Partial<MainMenuItem>): MainMenuItem {
  return {
    id: 'planning',
    label: 'Planning',
    icon: <svg />,
    active: false,
    onSelect: vi.fn(),
    ...overrides,
  }
}

describe('MainMenu', () => {
  it('marks the page that the person is on', () => {
    render(
      <MainMenu
        collapsed={false}
        items={[
          menuItem({ id: 'epics', label: 'All epics', active: true }),
          menuItem({ id: 'planning', label: 'Planning' }),
        ]}
      />,
    )

    expect(screen.getByRole('button', { name: 'All epics' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('button', { name: 'Planning' })).not.toHaveAttribute('aria-current')
  })

  it('opens the page that the person chooses', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<MainMenu collapsed={false} items={[menuItem({ onSelect })]} />)

    await user.click(screen.getByRole('button', { name: 'Planning' }))

    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('shows the last opened epic under its own heading', () => {
    render(
      <MainMenu
        collapsed={false}
        items={[]}
        lastOpenedEpic={menuItem({ id: 'factory', label: 'Software Factory UX' })}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Last opened epic' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Software Factory UX' })).toBeVisible()
  })

  it('draws nothing while it is collapsed', () => {
    const view = render(<MainMenu collapsed items={[menuItem({})]} />)

    expect(view.container).toBeEmptyDOMElement()
  })
})
