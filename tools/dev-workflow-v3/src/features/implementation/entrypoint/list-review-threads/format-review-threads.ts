import type { OpenReviewThreads } from '@living-architecture/dev-workflow-v3-use-cases/queries/open-review-threads'
import type { TextOutput } from '../../../../infra/cli/presentation/text-output'

type OpenReviewThread = OpenReviewThreads['files'][number]['threads'][number]

/** @riviere-role cli-output-formatter */
export function formatReviewThreads(
  open: Pick<OpenReviewThreads, 'pullRequestNumber' | 'url' | 'files' | 'count'>,
): TextOutput {
  return {
    text: [
      `PR: #${String(open.pullRequestNumber)} ${open.url}`,
      `Unresolved threads: ${String(open.count())}`,
      ...open.files.flatMap(({ file, threads }) => [
        '',
        `## ${file ?? 'no file'}`,
        ...threads.flatMap((thread) => linesFor(thread)),
      ]),
    ].join('\n'),
    exitCode: 0,
  }
}

function linesFor(thread: OpenReviewThread): readonly string[] {
  return [
    `- Thread: ${thread.id}`,
    `  Line: ${thread.line === null ? '—' : String(thread.line)}`,
    `  Authors: ${thread.authors.join(', ')}`,
    `  Latest comment: ${thread.latestComment}`,
  ]
}
