import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RetryNotice } from './index'

describe('RetryNotice', () => {
  it('reads again when the person asks for it', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(
      <RetryNotice
        title="GitHub does not answer"
        message="Your open tickets are missing."
        severity="warning"
        onRetry={onRetry}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('GitHub does not answer')
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
