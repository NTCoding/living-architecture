import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button, ModalActions } from './index'

describe('ModalActions', () => {
  it('shows the problem before the buttons', () => {
    const { container } = render(
      <ModalActions problem={<p>This title is taken.</p>}>
        <Button>Cancel</Button>
        <Button>Create the epic</Button>
      </ModalActions>,
    )

    expect(container).toHaveTextContent('This title is taken.CancelCreate the epic')
  })

  it('keeps the buttons in view when the window is taller than the screen', () => {
    const { container } = render(
      <ModalActions>
        <Button>Cancel</Button>
      </ModalActions>,
    )

    expect(container.firstElementChild).toHaveClass('sticky')
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeVisible()
  })
})
