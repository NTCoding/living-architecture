import { describe, expect, it } from 'vitest'
import { marginFitsRow } from './margin-seat'

// The stages (216px), the comments (320px), the gaps (40px) and a document of 480px.
const NARROWEST_ROW_WITH_COMMENTS = 1056

describe('marginFitsRow', () => {
  it('keeps the comments in a row that has not been measured yet', () => {
    expect(marginFitsRow(undefined)).toBe(true)
  })

  it('keeps the comments in the narrowest row that has room for them', () => {
    expect(marginFitsRow(NARROWEST_ROW_WITH_COMMENTS)).toBe(true)
  })

  it('closes the comments in a row that is one pixel too narrow', () => {
    expect(marginFitsRow(NARROWEST_ROW_WITH_COMMENTS - 1)).toBe(false)
  })
})
