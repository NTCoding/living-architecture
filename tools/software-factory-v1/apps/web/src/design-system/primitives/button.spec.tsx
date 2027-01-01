import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from './index'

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
