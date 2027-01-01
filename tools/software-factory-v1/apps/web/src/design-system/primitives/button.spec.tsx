import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button, ButtonLink } from './index'

describe('Button', () => {
  it('is a disabled button with its text as its label when it is given disabled', () => {
    render(
      <Button variant="primary" size="sm" disabled>
        Save
      </Button>,
    )

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('submits no form unless it is told to', () => {
    render(<Button>Cancel</Button>)

    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveAttribute('type', 'button')
  })
})

describe('ButtonLink', () => {
  it('opens the other site in a new tab', () => {
    render(<ButtonLink href="https://github.com/">Open the pull request</ButtonLink>)

    const link = screen.getByRole('link', { name: 'Open the pull request' })
    expect(link).toHaveAttribute('href', 'https://github.com/')
    expect(link).toHaveAttribute('target', '_blank')
  })
})
