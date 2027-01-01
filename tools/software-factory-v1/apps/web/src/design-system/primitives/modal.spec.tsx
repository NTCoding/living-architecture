import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Modal } from './index'

describe('Modal', () => {
  it('has its title as its label while it is open', () => {
    render(
      <Modal open title="Confirm Action" onOpenChange={vi.fn()}>
        <div>Modal body</div>
      </Modal>,
    )

    expect(screen.getByRole('dialog', { name: 'Confirm Action' })).toHaveTextContent('Modal body')
  })

  it('says what happens in its description', () => {
    render(
      <Modal
        open
        size="wide"
        title="Return to PRD?"
        description="No document is deleted."
        onOpenChange={vi.fn()}
      >
        <div>Modal body</div>
      </Modal>,
    )

    expect(screen.getByRole('dialog')).toHaveAccessibleDescription('No document is deleted.')
  })

  it('calls onOpenChange with false when the reader presses Close', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <Modal open title="Confirm Action" onOpenChange={onOpenChange}>
        <div>Modal body</div>
      </Modal>,
    )

    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
