import { describe, expect, it } from 'vitest'
import { listMastraProviders } from './mastra-provider'

describe('listMastraProviders', () => {
  it('knows the models and the key of a provider', () => {
    const anthropic = listMastraProviders().find(({ id }) => id === 'anthropic')

    expect(anthropic?.keyVariables).toStrictEqual(['ANTHROPIC_API_KEY'])
    expect(anthropic?.models).toContain('claude-sonnet-4-6')
  })

  it('knows every variable of a provider that reads several', () => {
    const google = listMastraProviders().find(({ id }) => id === 'google')

    expect(google?.keyVariables.length).toBeGreaterThan(1)
  })
})
