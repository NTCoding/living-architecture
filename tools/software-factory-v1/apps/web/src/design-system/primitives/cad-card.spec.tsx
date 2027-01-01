import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CadCard } from './index'

describe('CadCard', () => {
  it('calls onClick once when the person presses the card', async () => {
    const user = userEvent.setup()
    const onCardClick = vi.fn()
    render(<CadCard code="EP-15" title="Software Factory UX" onClick={onCardClick} />)

    await user.click(screen.getByRole('button', { name: /Software Factory UX/ }))

    expect(onCardClick).toHaveBeenCalledTimes(1)
  })

  it('shows everything that it is given', () => {
    render(
      <CadCard
        code="EP-15"
        statusLabel="Needs attention"
        statusTone="amber"
        title="Software Factory UX"
        summary="Plan an epic in one place."
        footerLeft="2 open comments"
        footerRight="Updated 28 Nov"
        onClick={vi.fn()}
      >
        Stage 3 of 7
      </CadCard>,
    )

    expect(screen.getByRole('button')).toHaveTextContent(
      'EP-15Needs attentionSoftware Factory UXPlan an epic in one place.Stage 3 of 72 open commentsUpdated 28 Nov',
    )
  })

  it('keeps the foot of the card when only its left side is known', () => {
    render(
      <CadCard code="#410" title="Emit logs" footerLeft="Pull request #431" onClick={vi.fn()} />,
    )

    expect(screen.getByText('Pull request #431')).toBeVisible()
  })

  it('shows a summary of 110 characters whole', () => {
    const summary = `${'word '.repeat(21)}whole`
    render(<CadCard code="EP-15" title="Filters" summary={summary} onClick={vi.fn()} />)

    expect(screen.getByText(summary)).toBeVisible()
  })

  it('cuts a longer summary between two words, without the comma at its end', () => {
    const summary = `${'word '.repeat(20)}short, and the last words`
    render(<CadCard code="EP-15" title="Filters" summary={summary} onClick={vi.fn()} />)

    expect(screen.getByText(`${'word '.repeat(20)}short…`)).toBeVisible()
  })
})
