import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Modal } from './index'

describe('Modal', () => {
  it('is a dialog named after its title while it is open', () => {
    render(
      <Modal open title="Confirm Action" onOpenChange={vi.fn()}>
        <div>Modal body</div>
      </Modal>,
    )

    expect(screen.getByRole('dialog', { name: 'Confirm Action' })).toHaveTextContent('Modal body')
  })

  it('calls onOpenChange with false when the reader presses Close modal', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <Modal open title="Confirm Action" onOpenChange={onOpenChange}>
        <div>Modal body</div>
      </Modal>,
    )

    await user.click(screen.getByRole('button', { name: 'Close modal' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it.each([
    { field: 'closes', props: {}, calls: 1 },
    { field: 'stays open', props: { 'data-owns-escape': '' }, calls: 0 },
  ])('$field after Escape in a field with $props', async ({ props, calls }) => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <Modal open title="Confirm Action" onOpenChange={onOpenChange}>
        <div {...props}>
          <input aria-label="Model" />
        </div>
      </Modal>,
    )

    await user.click(screen.getByLabelText('Model'))
    await user.keyboard('{Escape}')

    expect(onOpenChange).toHaveBeenCalledTimes(calls)
  })
})
