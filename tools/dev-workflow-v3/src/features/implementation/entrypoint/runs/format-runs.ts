import type { FactoryRuns } from '@living-architecture/dev-workflow-v3-use-cases/queries/factory-runs'
import type { TextOutput } from '../../../../infra/cli/presentation/text-output'

/** @riviere-role cli-output-formatter */
export function formatRuns(all: Pick<FactoryRuns, 'runs'>): TextOutput {
  return {
    text:
      all.runs.length === 0
        ? 'No runs yet.'
        : all.runs.map((run) => `${run.runId} ${run.status}`).join('\n'),
    exitCode: 0,
  }
}
