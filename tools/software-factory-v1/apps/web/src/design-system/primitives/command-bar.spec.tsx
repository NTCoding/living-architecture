import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CommandBar } from './index'

describe('CommandBar', () => {
  it('explains a status in its tooltip', () => {
    render(
      <CommandBar
        factoryStatus={{
          label: 'Test data',
          tooltip: 'The factory was started with made-up epics.',
          tone: 'amber',
        }}
        agentStatus={{ label: 'Agent connected', tooltip: 'It was here at 13:24.', tone: 'teal' }}
        inboxCount={0}
        onToggleMenu={vi.fn()}
        onOpenInbox={vi.fn()}
      />,
    )

    expect(screen.getByText('Test data')).toHaveAttribute(
      'title',
      'The factory was started with made-up epics.',
    )
    expect(screen.getByText('Agent connected')).toHaveAttribute('title', 'It was here at 13:24.')
  })

  it('shows how many things wait in the inbox', () => {
    render(<CommandBar inboxCount={10} onToggleMenu={vi.fn()} onOpenInbox={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Inbox (10 items waiting)' })).toHaveTextContent(
      'Inbox10',
    )
  })

  it('shows no number when nothing waits, and marks the inbox while it is open', () => {
    render(<CommandBar inboxCount={0} inboxActive onToggleMenu={vi.fn()} onOpenInbox={vi.fn()} />)

    const inbox = screen.getByRole('button', { name: 'Inbox (0 items waiting)' })
    expect(inbox).toHaveTextContent(/^Inbox$/)
    expect(inbox).toHaveAttribute('aria-current', 'page')
  })

  it('puts the examples back when the person asks for it', async () => {
    const user = userEvent.setup()
    const onResetDemoData = vi.fn()
    render(
      <CommandBar
        inboxCount={0}
        onToggleMenu={vi.fn()}
        onOpenInbox={vi.fn()}
        onResetDemoData={onResetDemoData}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Reset the examples' }))

    expect(onResetDemoData).toHaveBeenCalledTimes(1)
  })
})
