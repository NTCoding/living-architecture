import { describe, expect, it } from 'vitest'
import { countedLabel } from './counted-label'

describe('countedLabel', () => {
  it.each([
    [0, '0 edits'],
    [1, '1 edit'],
    [2, '2 edits'],
  ])('uses the plural for every number except 1: %i', (count, label) => {
    expect(countedLabel(count, 'edit', 'edits')).toBe(label)
  })
})
