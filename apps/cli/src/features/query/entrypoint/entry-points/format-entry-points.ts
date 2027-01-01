import {
  EntryPointList,
  type EntryPointComponent,
  type ListEntryPointsResult,
} from '@living-architecture/riviere-builder-use-cases/features/query/queries/list-entry-points-result'
import { formatList } from '../../../../infra/cli/presentation/format-list'
import { formatSuccess } from '../../../../infra/cli/presentation/output'
import { formatQueryGraphLoadFailure } from '../../../../infra/cli/presentation/query-graph-load-failure-output'
import type { TextOutput } from '../../../../infra/cli/presentation/text-output'

/** @riviere-role cli-output-formatter */
export function formatEntryPoints(
  result: ListEntryPointsResult,
  options: { readonly json?: boolean },
): TextOutput {
  if (!(result instanceof EntryPointList)) {
    return { text: JSON.stringify(formatQueryGraphLoadFailure(result)) }
  }
  if (options.json === true) {
    return { text: JSON.stringify(formatSuccess(result)) }
  }
  return formatList(result.entryPoints, {
    noun: { singular: 'entry point', plural: 'entry points' },
    whenEmpty: 'No entry points found.',
    columns: [
      { kind: 'text', textOf: (entryPoint: EntryPointComponent) => entryPoint.type },
      { kind: 'text', textOf: (entryPoint: EntryPointComponent) => entryPoint.name },
      { kind: 'text', textOf: (entryPoint: EntryPointComponent) => entryPoint.domain },
    ],
  })
}
