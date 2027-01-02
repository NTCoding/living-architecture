import { describe, expect, it } from 'vitest'
import { ModelIdentifier, ModelWithoutProvider } from './model-identifier'

describe('ModelIdentifier', () => {
  it.each([
    'anthropic/claude-sonnet-4-6',
    'deepseek/deepseek-v4.1-flash',
    'openrouter/anthropic/claude-sonnet-4-6',
    'ollama/llama3:8b',
  ])('accepts %s', (model) => {
    expect(ModelIdentifier.parse(model).value()).toBe(model)
  })

  it.each(['claude-sonnet-4-6', '/claude-sonnet-4-6', 'anthropic/', 'anthropic/claude sonnet', ''])(
    'rejects "%s"',
    (model) => {
      expect(() => ModelIdentifier.parse(model)).toThrow(new ModelWithoutProvider(model))
    },
  )

  it('explains what a model looks like', () => {
    expect(new ModelWithoutProvider('nonsense').message).toBe(
      '"nonsense" isn\'t a model of a provider. Write the provider first, such as anthropic/claude-sonnet-4-6.',
    )
  })
})
