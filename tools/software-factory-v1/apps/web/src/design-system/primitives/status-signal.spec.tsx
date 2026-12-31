import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusSignal } from './index'

describe('StatusSignal', () => {
  it('shows its label', () => {
    render(<StatusSignal tone="teal" label="MERGED" />)

    expect(screen.getByText('MERGED')).toBeInTheDocument()
  })
})
