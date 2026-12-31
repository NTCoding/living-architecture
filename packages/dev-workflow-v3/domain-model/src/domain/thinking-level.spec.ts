import { describe, expect, it } from 'vitest'
import { ThinkingLevel, UnknownThinkingLevel } from './thinking-level'

describe('ThinkingLevel', () => {
  it.each(['off', 'low', 'medium', 'high'])('accepts %s', (level) => {
    expect(ThinkingLevel.parse(level).value()).toBe(level)
  })

  it('rejects a level that does not exist', () => {
    expect(() => ThinkingLevel.parse('huge')).toThrow(new UnknownThinkingLevel('huge'))
  })

  it('explains which levels exist', () => {
    expect(new UnknownThinkingLevel('huge').message).toBe(
      '"huge" isn\'t a thinking level. Use off, low, medium or high.',
    )
  })
})
