import { describe, expect, it } from 'vitest'
import { parseUsableModels } from './usable-models'

describe('parseUsableModels', () => {
  it('returns the models', () => {
    const value = { models: ['anthropic/claude-sonnet-4-6'] }

    expect(parseUsableModels(value)).toStrictEqual({ success: true, data: value })
  })

  it('explains what is wrong with another value', () => {
    expect(parseUsableModels({ models: [''] })).toStrictEqual({
      success: false,
      issues: ['models.0: Too small: expected string to have >=1 characters'],
    })
  })
})
