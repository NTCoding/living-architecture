import { describe, expect, it } from 'vitest'
import { marginFitsRow } from './margin-seat'

// The 210px stage rail, the row's 39px of gaps, the margin's 344px seat and a 400px prose measure.
const THE_NARROWEST_ROW_THAT_KEEPS_THE_MARGIN = 993

describe('marginFitsRow', () => {
  it('keeps the margin in a row that has not been measured yet', () => {
    expect(marginFitsRow(undefined)).toBe(true)
  })

  it.each([THE_NARROWEST_ROW_THAT_KEEPS_THE_MARGIN, THE_NARROWEST_ROW_THAT_KEEPS_THE_MARGIN + 1])(
    'keeps the margin in a row of %ipx',
    (rowWidth) => {
      expect(marginFitsRow(rowWidth)).toBe(true)
    },
  )

  it('drops the margin from a row one pixel too narrow for it', () => {
    expect(marginFitsRow(THE_NARROWEST_ROW_THAT_KEEPS_THE_MARGIN - 1)).toBe(false)
  })

  it('keeps the margin in the 1018px row a 1280 window gives the workspace', () => {
    expect(marginFitsRow(1018)).toBe(true)
  })
})
