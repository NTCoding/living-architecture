import type { ListDomainsResult } from '@living-architecture/riviere-builder-use-cases/features/query/queries/list-domains-result'
import { formatList } from '../../../../infra/cli/presentation/format-list'
import { formatSuccess } from '../../../../infra/cli/presentation/output'
import { formatQueryGraphLoadFailure } from '../../../../infra/cli/presentation/query-graph-load-failure-output'
import type { TextOutput } from '../../../../infra/cli/presentation/text-output'

interface FormatDomainsOptions {
  readonly json?: boolean
}

/** @riviere-role cli-output-formatter */
export function formatDomains(
  result: ListDomainsResult,
  options: FormatDomainsOptions,
): TextOutput {
  if ('kind' in result) return { text: JSON.stringify(formatQueryGraphLoadFailure(result)) }
  if (options.json) return { text: JSON.stringify(formatSuccess(result)) }
  return formatList(result.domains, {
    noun: { singular: 'domain', plural: 'domains' },
    whenEmpty: 'No domains found.',
    columns: [
      { kind: 'text', textOf: (domain) => domain.name },
      {
        kind: 'count',
        countOf: (domain) => domain.componentCounts.total,
        noun: { singular: 'component', plural: 'components' },
      },
    ],
  })
}
