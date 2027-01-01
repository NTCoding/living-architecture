import { describe, expect, it } from 'vitest'
import { UsableModels } from './usable-models'

const providers = [
  { id: 'zai', keyVariables: ['ZAI_KEY'], models: ['glm-5.3'] },
  { id: 'google', keyVariables: ['GOOGLE_KEY', 'GEMINI_KEY'], models: ['pro', 'flash'] },
]

describe('UsableModels', () => {
  it('has only the models of providers with a key', () => {
    const usable = UsableModels.from(providers, (variable) => variable === 'GEMINI_KEY')

    expect(usable.models).toStrictEqual(['google/flash', 'google/pro'])
  })

  it('has no models without a key', () => {
    expect(UsableModels.from(providers, () => false).models).toStrictEqual([])
  })
})
