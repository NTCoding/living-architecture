import { Command } from 'commander'
import type { ListDomains } from '@living-architecture/riviere-builder-use-cases/features/query/queries/list-domains'
import { getDefaultGraphPathDescription } from '../../../../infra/cli/presentation/graph-path-option'
import { writeTextOutput } from '../../../../infra/cli/presentation/write-text-output'
import { formatDomains } from './format-domains'

interface DomainsOptions {
  graph?: string
  json?: boolean
}

/** @riviere-role cli-entrypoint-dependencies */
export interface CreateDomainsCommandEntrypointDependencies {
  readonly listDomains: ListDomains
  readonly getDefaultGraphPathDescription: typeof getDefaultGraphPathDescription
  readonly formatDomains: typeof formatDomains
  readonly writeTextOutput: typeof writeTextOutput
}

/** @riviere-role cli-entrypoint */
export function createDomainsCommand(
  dependencies: CreateDomainsCommandEntrypointDependencies,
): Command {
  return new Command('domains')
    .description('List domains with component counts')
    .addHelpText(
      'after',
      `
Prints the number of domains, then a row per domain with its number of components.

Examples:
  $ riviere query domains
  $ riviere query domains --json

Example output:
  3 domains

  orders    12 components
  payment    1 component
  shipping   0 components
`,
    )
    .option('--graph <path>', dependencies.getDefaultGraphPathDescription())
    .option('--json', 'Output result as JSON')
    .action(async (options: DomainsOptions) => {
      const result = dependencies.listDomains.execute({ graphPathOption: options.graph })
      dependencies.writeTextOutput(dependencies.formatDomains(result, options))
    })
}
