import { Command } from 'commander'
import { getDefaultGraphPathDescription } from '../../../../infra/cli/presentation/graph-path-option'
import { writeTextOutput } from '../../../../infra/cli/presentation/write-text-output'
import type { ListEntryPoints } from '@living-architecture/riviere-builder-use-cases/features/query/queries/list-entry-points'
import { formatEntryPoints } from './format-entry-points'

interface EntryPointsOptions {
  graph?: string
  json?: boolean
}

/** @riviere-role cli-entrypoint-dependencies */
export interface CreateEntryPointsCommandEntrypointDependencies {
  readonly listEntryPoints: ListEntryPoints
  readonly getDefaultGraphPathDescription: typeof getDefaultGraphPathDescription
  readonly formatEntryPoints: typeof formatEntryPoints
  readonly writeTextOutput: typeof writeTextOutput
}

/** @riviere-role cli-entrypoint */
export function createEntryPointsCommand(
  dependencies: CreateEntryPointsCommandEntrypointDependencies,
): Command {
  const { listEntryPoints } = dependencies
  return new Command('entry-points')
    .description(
      'Prints the number of entry points, then a row per entry point with its type, name and domain; prints "No entry points found." instead when there are none.',
    )
    .addHelpText(
      'after',
      `
Prints the number of entry points, then a row per entry point with its type, name and domain; prints "No entry points found." instead when there are none.

Examples:
  $ riviere query entry-points
  $ riviere query entry-points --json

Example output:
  3 entry points

  UI      Place Order Form         ui
  API     POST /orders/:id/cancel  orders
  Custom  Update Tracking Cron     shipping
`,
    )
    .option('--graph <path>', dependencies.getDefaultGraphPathDescription())
    .option('--json', 'Output result as JSON')
    .action(async (options: EntryPointsOptions) => {
      const result = listEntryPoints.execute({ graphPathOption: options.graph })
      dependencies.writeTextOutput(dependencies.formatEntryPoints(result, options))
    })
}
