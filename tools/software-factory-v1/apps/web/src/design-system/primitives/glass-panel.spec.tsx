import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GlassPanel } from './index'

describe('GlassPanel', () => {
  it('draws its children on the glass surface', () => {
    render(
      <GlassPanel elevated padding="sm">
        On the glass
      </GlassPanel>,
    )

    expect(screen.getByText('On the glass')).toHaveClass('cad-glass-panel')
  })
})
