import { describe, expect, it } from 'vitest'
import { parsePlanningBoardGrouping } from './entrypoint'

describe('parsePlanningBoardGrouping', () => {
  it('returns the stage-by-stage grouping when it is requested', () => {
    expect(parsePlanningBoardGrouping('stage-by-stage')).toBe('stage-by-stage')
  })

  it.each([undefined, 'unknown'])('returns the 5-grouped grouping for %s', (raw) => {
    expect(parsePlanningBoardGrouping(raw)).toBe('5-grouped')
  })
})
