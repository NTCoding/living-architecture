import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Panel } from './index'

describe('Panel', () => {
  it('draws its children on the white surface', () => {
    render(<Panel>The words of a page</Panel>)

    expect(screen.getByText('The words of a page')).toHaveClass('cad-panel', 'p-5')
  })

  it('leaves the space to its children when it has no padding', () => {
    render(<Panel padding="none">A table</Panel>)

    expect(screen.getByText('A table')).not.toHaveClass('p-5')
  })
})
