import { describe, expect, it } from 'vitest'
import { ReviewedChange } from './reviewed-change'

function changeOf(addedLines: number): ReviewedChange {
  return ReviewedChange.parse([{ path: 'src/order.ts', addedLines, removedLines: 1 }])
}

describe('ReviewedChange', () => {
  it.each([
    [19_999, true],
    [20_000, false],
  ])('may fit in a prompt with %i added lines: %s', (addedLines, mayFit) => {
    expect(changeOf(addedLines).mayFitInAPrompt()).toBe(mayFit)
  })

  it.each([
    [300_000, true],
    [300_001, false],
  ])('fits in a prompt with %i characters: %s', (characters, fits) => {
    expect(changeOf(1).fitsInAPrompt('x'.repeat(characters))).toBe(fits)
  })

  it('lists its files with their lines', () => {
    expect(changeOf(7).listOfFiles()).toBe('- src/order.ts (+7 -1)')
  })
})
