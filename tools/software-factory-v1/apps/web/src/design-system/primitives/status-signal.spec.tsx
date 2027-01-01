import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusSignal } from './index'

describe('StatusSignal', () => {
  it('shows its label in the colour of its tone', () => {
    render(<StatusSignal tone="teal" label="Merged" />)

    expect(screen.getByText('Merged')).toHaveAttribute('data-tone', 'teal')
  })

  it('is neutral when no tone is chosen', () => {
    render(<StatusSignal label="Not started" />)

    expect(screen.getByText('Not started')).toHaveAttribute('data-tone', 'neutral')
  })
})
