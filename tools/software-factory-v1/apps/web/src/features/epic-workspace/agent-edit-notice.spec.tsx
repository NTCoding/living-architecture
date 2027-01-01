import type { AgentEditNoticeSnapshot } from '@software-factory/planning-published-language'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AgentEditNotice } from './agent-edit-notice'

function edit(id: string, summary: string): AgentEditNoticeSnapshot {
  return {
    id,
    epicSlug: 'invoice-export',
    docType: 'prd',
    kind: 'applied',
    summary,
    createdAt: '2026-11-28T10:13:00.000Z',
    acknowledged: false,
  }
}

describe('AgentEditNotice', () => {
  it('shows nothing while the agent changed nothing', () => {
    const { container } = render(<AgentEditNotice edits={[]} close={vi.fn()} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('shows the summary of every change', () => {
    render(
      <AgentEditNotice
        edits={[edit('E-01', 'Added the scope.'), edit('E-02', 'Removed the second goal.')]}
        close={vi.fn()}
      />,
    )

    const notice = screen.getByRole('region', { name: 'Changes of the agent' })
    expect(notice).toHaveTextContent('Added the scope.')
    expect(notice).toHaveTextContent('Removed the second goal.')
  })

  it('calls close when the person presses Close', async () => {
    const close = vi.fn()
    render(<AgentEditNotice edits={[edit('E-01', 'Added the scope.')]} close={close} />)

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(close).toHaveBeenCalledTimes(1)
  })
})
