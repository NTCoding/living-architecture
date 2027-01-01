import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CadCard } from './index'

describe('CadCard', () => {
  it('calls onClick once when the reader presses the card', async () => {
    const user = userEvent.setup()
    const onCardClick = vi.fn()
    render(
      <CadCard
        code="EP-15"
        statusLabel="PRD APPROVAL"
        statusTone="cobalt"
        title="Software Factory UX"
        summary="Flow-first interface"
        footerLeft="2 threads"
        footerRight="verified"
        onClick={onCardClick}
      />,
    )

    await user.click(screen.getByRole('button', { name: /EP-15/ }))

    expect(onCardClick).toHaveBeenCalledTimes(1)
  })

  it('draws a warning sign in front of its status when it needs attention', () => {
    render(<CadCard code="#411" statusLabel="ATTENTION" needsAttention title="Move the keys" />)

    expect(screen.getByText('ATTENTION').querySelector('svg')).not.toBeNull()
  })

  it('shows its children in an article rather than a button when it has no onClick', () => {
    render(<CadCard>Plain static card</CadCard>)

    expect(screen.getByRole('article')).toHaveTextContent('Plain static card')
    expect(screen.queryByRole('button')).toBeNull()
  })
})
