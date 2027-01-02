import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusSignal } from './index'

describe('StatusSignal', () => {
  it('shows its label', () => {
    render(<StatusSignal tone="teal" label="MERGED" />)

    expect(screen.getByText('MERGED')).toBeInTheDocument()
  })

  it.each([
    { needsAttention: true, signs: 1 },
    { needsAttention: false, signs: 0 },
  ])(
    'draws $signs warning signs when needsAttention is $needsAttention',
    ({ needsAttention, signs }) => {
      render(<StatusSignal label="ATTENTION" needsAttention={needsAttention} />)

      expect(screen.getByText('ATTENTION').querySelectorAll('svg')).toHaveLength(signs)
    },
  )
})
