import { describe, expect, it } from 'vitest'
import { marginFitsRow } from './margin-seat'

// The 210px stage rail, the row's 39px of gaps, the margin's 344px seat and a 400px prose measure.
const THE_NARROWEST_ROW_THAT_KEEPS_THE_MARGIN = 993

describe('the comment margin seat', () => {
  it('gives the margin to a row that has not been measured yet', () => {
    expect(marginFitsRow(undefined)).toBe(true)
  })

  it('keeps the margin in a row wide enough for it and gives it up in a narrower one', () => {
    expect(marginFitsRow(THE_NARROWEST_ROW_THAT_KEEPS_THE_MARGIN)).toBe(true)
    expect(marginFitsRow(THE_NARROWEST_ROW_THAT_KEEPS_THE_MARGIN + 1)).toBe(true)
    expect(marginFitsRow(THE_NARROWEST_ROW_THAT_KEEPS_THE_MARGIN - 1)).toBe(false)
  })

  it('keeps the margin in the 1018px row a 1280 window gives the workspace', () => {
    expect(marginFitsRow(1018)).toBe(true)
  })
})
