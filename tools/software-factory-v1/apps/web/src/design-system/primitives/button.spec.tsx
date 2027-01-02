import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button, ButtonLink } from './index'

describe('Button', () => {
  it('is a disabled button named after its children when it is given disabled', () => {
    render(
      <Button variant="primary" size="sm" disabled>
        Save
      </Button>,
    )

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })
})

describe('ButtonLink', () => {
  it('opens the other site in a new tab', () => {
    render(<ButtonLink href="https://github.com/pull/552">Open the pull request</ButtonLink>)

    const link = screen.getByRole('link', { name: 'Open the pull request' })

    expect(link).toHaveAttribute('href', 'https://github.com/pull/552')
    expect(link).toHaveAttribute('target', '_blank')
  })
})
