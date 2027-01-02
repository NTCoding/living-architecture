import type { ReviewFinding } from '@software-factory/execution-telemetry-published-language'

const PULL_REQUESTS_URL = 'https://github.com/NTCoding/living-architecture/pull'
const WORKFLOW_FEATURE = 'packages/riviere-extract-ts/use-cases/src/features/workflow'

/**
 * What the reviewers found in the pull request that loads a workflow by its name.
 * @riviere-role data-access-storage
 */
export function findingsOfWorkflowLoading(): readonly ReviewFinding[] {
  const url = `${PULL_REQUESTS_URL}/431`
  return [
    {
      foundIn: 'AI review 1',
      reviewer: 'code-review',
      place: `${WORKFLOW_FEATURE}/data-access/riviere-project/riviere-project-repository.ts:84`,
      problem: 'A workflow name that starts with a hyphen is read as an option of the command.',
      status: 'fixed',
      fix: 'The command now refuses such a name and says which characters a name can have.',
      url: `${url}#discussion_r2871104411`,
    },
    {
      foundIn: 'AI review 1',
      reviewer: 'task-check',
      place: `${WORKFLOW_FEATURE}/data-access/riviere-project/riviere-project-repository.spec.ts`,
      problem: 'No test covers a workflow name that doesn’t exist.',
      status: 'fixed',
      fix: 'A new test loads `weekly`, which doesn’t exist, and expects the list of known names.',
      url: `${url}#discussion_r2871104418`,
    },
    {
      foundIn: 'AI review 1',
      reviewer: 'task-check',
      place: `${WORKFLOW_FEATURE}/data-access/riviere-project/riviere-project-repository.spec.ts`,
      problem: 'No test covers a workflow file that isn’t valid YAML.',
      status: 'fixed',
      fix: 'A new test loads a broken file and expects the line number of the mistake.',
      url: `${url}#discussion_r2871104425`,
    },
  ]
}

/**
 * What the reviewers found in the pull request that removes the old aggregate.
 * @riviere-role data-access-storage
 */
export function findingsOfAggregateRemoval(): readonly ReviewFinding[] {
  const url = `${PULL_REQUESTS_URL}/429`
  return [
    {
      foundIn: 'AI review 1',
      reviewer: 'code-review',
      place: 'packages/riviere-extract-ts/domain-model/src/index.ts:14',
      problem: 'The package still exports `ExtractionProject`, so other code can go on using it.',
      status: 'fixed',
      fix: 'I removed the export. Nothing outside the package used it.',
      url: `${url}#discussion_r2870933102`,
    },
    {
      foundIn: 'AI review 1',
      reviewer: 'architecture-review',
      place: `${WORKFLOW_FEATURE}/commands/extract-draft-components.ts:31`,
      problem: 'The command changes the graph itself. That is the job of `RiviereProject`.',
      status: 'fixed',
      fix: 'The command now calls `RiviereProject.extractDraftComponents()` and saves the result.',
      url: `${url}#discussion_r2870933110`,
    },
    {
      foundIn: 'AI review 1',
      reviewer: 'task-check',
      place: 'docs/architecture/ddd/domain-guide.md',
      problem: 'The domain guide still lists `ExtractionProject`.',
      status: 'fixed',
      fix: 'I generated the guide again. It lists only `RiviereProject` now.',
      url: `${url}#discussion_r2870933117`,
    },
    {
      foundIn: 'AI review 2',
      reviewer: 'code-review',
      place: 'apps/demo/src/extraction-demo.ts:12',
      problem: 'The demo application still imports `ExtractionProject`.',
      status: 'fixed',
      fix: 'The demo application uses `RiviereProject` now.',
      url: `${url}#discussion_r2870951204`,
    },
  ]
}
