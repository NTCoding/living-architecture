import { describe, expect, it } from 'vitest'
import { marginFitsRow } from './margin-seat'

// The narrowest row that keeps the stage rail, the prose measure and the margin's seat at once.
const THE_NARROWEST_ROW_THAT_KEEPS_THE_MARGIN = 1160

describe('the comment margin seat', () => {
  it('gives the margin to a row that has not been measured yet', () => {
    expect(marginFitsRow(undefined)).toBe(true)
  })

  it('keeps the margin in a row wide enough for it and gives it up in a narrower one', () => {
    expect(marginFitsRow(THE_NARROWEST_ROW_THAT_KEEPS_THE_MARGIN)).toBe(true)
    expect(marginFitsRow(THE_NARROWEST_ROW_THAT_KEEPS_THE_MARGIN + 1)).toBe(true)
    expect(marginFitsRow(THE_NARROWEST_ROW_THAT_KEEPS_THE_MARGIN - 1)).toBe(false)
  })
})
