import { describe, expect, it } from 'vitest'
import { groupsOfModels, nameOfModel } from './usable-models'

const MODELS = ['zai/glm-5.3', 'opencode-go/glm-5.3', 'opencode-go/kimi-k3', 'openai/gpt-6-luna']

describe('nameOfModel', () => {
  it.each([
    { model: 'opencode-go/kimi-k3', name: 'kimi-k3' },
    { model: 'opencode-go/glm-5.3', name: 'opencode-go/glm-5.3' },
  ])('is $name for $model', ({ model, name }) => {
    expect(nameOfModel(model, MODELS)).toBe(name)
  })
})

describe('groupsOfModels', () => {
  it('has the provider of the chosen model first and then the others from A to Z', () => {
    const groups = groupsOfModels(MODELS, [], 'opencode-go/kimi-k3')

    expect(groups).toStrictEqual([
      {
        title: 'opencode go',
        provider: 'opencode-go',
        models: ['opencode-go/glm-5.3', 'opencode-go/kimi-k3'],
      },
      { title: 'openai', provider: 'openai', models: ['openai/gpt-6-luna'] },
      { title: 'zai', provider: 'zai', models: ['zai/glm-5.3'] },
    ])
  })

  it('has the favourites on top and only there', () => {
    const groups = groupsOfModels(MODELS, ['opencode-go/kimi-k3', 'gone/model'], '')

    expect(groups[0]).toStrictEqual({ title: 'Favourites', models: ['opencode-go/kimi-k3'] })
    expect(groups.find(({ title }) => title === 'opencode go')?.models).toStrictEqual([
      'opencode-go/glm-5.3',
    ])
  })
})
