import { Command } from 'commander'
import type { ListReviewThreads } from '@living-architecture/dev-workflow-v3-use-cases/queries/list-review-threads'
import type { writeTextOutput } from '../../../../infra/cli/presentation/write-text-output'
import type { formatReviewThreads } from './format-review-threads'

/** @riviere-role cli-entrypoint-dependencies */
export interface ListReviewThreadsEntrypointDependencies {
  readonly listReviewThreads: Pick<ListReviewThreads, 'execute'>
  readonly formatReviewThreads: typeof formatReviewThreads
  readonly writeTextOutput: typeof writeTextOutput
}

/** @riviere-role cli-entrypoint */
export function createListReviewThreadsCommand(
  dependencies: ListReviewThreadsEntrypointDependencies,
): Command {
  return new Command('list-review-threads')
    .description('list the unresolved review threads of a pull request without changing them')
    .argument('<pull-request>', 'the number of the pull request')
    .action(async (pullRequest: string) => {
      const open = await dependencies.listReviewThreads.execute({ pullRequestNumber: pullRequest })
      dependencies.writeTextOutput(dependencies.formatReviewThreads(open))
    })
}
