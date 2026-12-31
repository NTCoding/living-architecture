import { describe, expect, it } from 'vitest'
import { formatEpicStatusLines } from './epic-output'

describe('formatEpicStatusLines', () => {
  it('returns “No epics found.” for an empty list', () => {
    expect(formatEpicStatusLines([])).toBe('No epics found.')
  })
})
