import { afterEach, describe, expect, it, vi } from 'vitest'
import { UsableModels } from '@living-architecture/dev-workflow-v3-use-cases/queries/usable-models'
import { createModelsCommand } from './entrypoint'
import { formatModels } from './format-models'

const providers = [
  { id: 'zai', keyVariables: ['FACTORY_TEST_ZAI_KEY'], models: ['glm-5.3', 'glm-5.3-flash'] },
]

async function shown(key: string | undefined) {
  vi.stubEnv('FACTORY_TEST_ZAI_KEY', key)
  const writeTextOutput = vi.fn()
  await createModelsCommand({
    listModels: {
      execute: ({ filledVariables }) =>
        UsableModels.from(providers, (variable) => filledVariables.includes(variable)),
    },
    formatModels,
    writeTextOutput,
  }).parseAsync(['node', 'factory'])
  return writeTextOutput
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('models', () => {
  it('shows one model on each line', async () => {
    expect(await shown('a key')).toHaveBeenCalledWith({
      text: 'zai/glm-5.3\nzai/glm-5.3-flash',
      exitCode: 0,
    })
  })

  it.each(['', undefined])('fails when the key is %j', async (key) => {
    expect(await shown(key)).toHaveBeenCalledWith({
      text: null,
      error: 'The factory has no key for any provider of models.',
      exitCode: 1,
    })
  })
})
