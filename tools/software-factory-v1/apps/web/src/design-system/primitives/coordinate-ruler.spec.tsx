import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CoordinateRuler } from './index'

describe('CoordinateRuler', () => {
  it('ticks the X axis from 000 to 120 in steps of 20', () => {
    const view = render(<CoordinateRuler rightLabel="1:1" />)

    expect(
      Array.from(view.container.querySelectorAll('span')).map((tick) => tick.textContent),
    ).toStrictEqual(['X:000', '020', '040', '060', '080', '100', '120', '1:1'])
  })
})
