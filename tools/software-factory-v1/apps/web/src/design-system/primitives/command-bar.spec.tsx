import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CommandBar } from './index'

describe('CommandBar', () => {
  it('explains the status pill in its tooltip', () => {
    render(
      <CommandBar
        statusPill={{
          label: 'SANDBOX',
          tooltip: 'Using disposable test data in .test-sandbox.',
          tone: 'amber',
        }}
        inboxUnreadCount={0}
        inboxActive
        onToggleRail={vi.fn()}
        onOpenInbox={vi.fn()}
        onResetDemoData={vi.fn()}
      />,
    )

    expect(screen.getByText('SANDBOX')).toHaveAttribute(
      'title',
      'Using disposable test data in .test-sandbox.',
    )
  })
})
