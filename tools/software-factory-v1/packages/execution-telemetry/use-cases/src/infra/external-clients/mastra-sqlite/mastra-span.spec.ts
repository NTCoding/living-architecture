import { describe, expect, it } from 'vitest'
import { parseMastraSpanLabel } from './mastra-span'

describe('parseMastraSpanLabel', () => {
  it('returns the quoted label of a span name', () => {
    expect(parseMastraSpanLabel("workflow step: 'load-issue'")).toBe('load-issue')
  })

  it('returns the whole span name when it has no quoted label', () => {
    expect(parseMastraSpanLabel('workflow run')).toBe('workflow run')
  })
})
