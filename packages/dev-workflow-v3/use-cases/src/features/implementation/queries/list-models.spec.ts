import { describe, expect, it } from 'vitest'
import { UsableModelsLoader } from '../data-access/models/usable-models-loader'
import { ListModels } from './list-models'

describe('ListModels', () => {
  it('lists the models of the providers that the factory has a key for', () => {
    const query = new ListModels(new UsableModelsLoader())

    const { models } = query.execute({ filledVariables: ['HOME', 'ANTHROPIC_API_KEY'] })

    expect(models).toContain('anthropic/claude-sonnet-4-6')
    expect(models.every((model) => model.startsWith('anthropic/'))).toBe(true)
  })
})
