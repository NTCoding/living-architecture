import type { UsableModels } from '@living-architecture/dev-workflow-v3-use-cases/queries/usable-models'
import type { TextOutput } from '../../../../infra/cli/presentation/text-output'

/**
 * One model on each line, so that a program can read them too.
 *
 * @riviere-role cli-output-formatter
 */
export function formatModels({ models }: Pick<UsableModels, 'models'>): TextOutput {
  return models.length === 0
    ? {
        text: null,
        error: 'The factory has no key for any provider of models.',
        exitCode: 1,
      }
    : { text: models.join('\n'), exitCode: 0 }
}
