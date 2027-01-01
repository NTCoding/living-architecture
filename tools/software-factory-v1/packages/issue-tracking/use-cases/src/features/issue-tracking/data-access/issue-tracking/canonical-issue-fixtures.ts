import type { GitHubIssueState } from '../../../../infra/external-clients/github-cli/github-issue'
import type {
  GitHubPullRequestRecord,
  GitHubPullRequestState,
  GitHubReviewDecision,
} from '../../../../infra/external-clients/github-cli/github-pull-request'
import type {
  StandInGhIssueRecord,
  StandInGhRecords,
} from '../../../../infra/external-clients/github-cli/stand-in-gh'

const REPOSITORY_URL = 'https://github.com/NTCoding/living-architecture'

function fixtureIssue(input: {
  readonly number: number
  readonly title: string
  readonly state: GitHubIssueState
  /** A ticket outside every epic has no milestone. */
  readonly milestone: string | null
  readonly label: string
  readonly assignee?: string | undefined
  readonly updatedAt: string
}): StandInGhIssueRecord {
  return {
    number: input.number,
    title: input.title,
    body: '',
    state: input.state,
    url: `${REPOSITORY_URL}/issues/${String(input.number)}`,
    labels: [{ name: input.label }],
    assignees: input.assignee === undefined ? [] : [{ login: input.assignee }],
    milestone: input.milestone === null ? null : { title: input.milestone },
    updatedAt: input.updatedAt,
  }
}

function fixturePullRequest(input: {
  readonly number: number
  readonly title: string
  readonly state: GitHubPullRequestState
  readonly closes: number
  readonly reviewDecision: GitHubReviewDecision
  readonly updatedAt: string
}): GitHubPullRequestRecord {
  return {
    number: input.number,
    title: input.title,
    state: input.state,
    isDraft: false,
    url: `${REPOSITORY_URL}/pull/${String(input.number)}`,
    reviewDecision: input.reviewDecision,
    closingIssuesReferences: [{ number: input.closes }],
    updatedAt: input.updatedAt,
  }
}

const ROLE_CHECK_ISSUES = [
  { number: 511, title: 'Hash the source files of a package' },
  { number: 512, title: 'Store the result of a role check by hash' },
  { number: 513, title: 'Skip a package whose hash did not change' },
  {
    number: 514,
    title: 'Drop stored results when the role configuration changes',
    assignee: 'octocat',
  },
  { number: 515, title: 'Report how many packages were skipped' },
  { number: 516, title: 'Run the cache in CI' },
].map((issue) =>
  fixtureIssue({
    ...issue,
    state: 'OPEN',
    milestone: 'role-check-incremental-cache',
    label: 'role-enforcement',
    updatedAt: '2026-11-27T18:00:00.000Z',
  }),
)

const SHIPPED_ISSUES = [
  {
    number: 380,
    title: 'Trace calls between handlers',
    milestone: 'phase-12-connection-detection',
  },
  { number: 381, title: 'Trace calls through ports', milestone: 'phase-12-connection-detection' },
  {
    number: 382,
    title: 'Report calls nobody resolves',
    milestone: 'phase-12-connection-detection',
  },
  { number: 350, title: 'Extract component metadata', milestone: 'phase-11-metadata-extraction' },
  { number: 351, title: 'Extract custom properties', milestone: 'phase-11-metadata-extraction' },
  { number: 320, title: 'Read a TypeScript project', milestone: 'phase-10-typescript-extraction' },
  { number: 321, title: 'Extract draft components', milestone: 'phase-10-typescript-extraction' },
].map((issue) =>
  fixtureIssue({
    ...issue,
    state: 'CLOSED',
    label: 'extraction',
    updatedAt: '2026-11-15T12:00:00.000Z',
  }),
)

const ISSUES: readonly StandInGhIssueRecord[] = [
  ...ROLE_CHECK_ISSUES,
  ...SHIPPED_ISSUES,
  fixtureIssue({
    number: 501,
    title: 'Living CAD shell, navy command bar, X-axis ruler, collapsible rails',
    state: 'CLOSED',
    milestone: 'software-factory-ux',
    label: 'software-factory',
    updatedAt: '2026-11-28T09:00:00.000Z',
  }),
  fixtureIssue({
    number: 502,
    title: 'All Epics + 5/10-stage Planning Board backed by marker.yml',
    state: 'CLOSED',
    milestone: 'software-factory-ux',
    label: 'software-factory',
    updatedAt: '2026-11-28T09:30:00.000Z',
  }),
  fixtureIssue({
    number: 503,
    title: 'Hybrid Markdown canvas + inline agent thread margin',
    state: 'OPEN',
    milestone: 'software-factory-ux',
    label: 'software-factory',
    updatedAt: '2026-11-28T10:00:00.000Z',
  }),
  fixtureIssue({
    number: 504,
    title: 'Read-only Mastra timing ruler + progressive-disclosure span drawer',
    state: 'OPEN',
    milestone: 'software-factory-ux',
    label: 'software-factory',
    updatedAt: '2026-11-28T10:10:00.000Z',
  }),
  fixtureIssue({
    number: 405,
    title: 'Introduce the approved extraction model',
    state: 'CLOSED',
    milestone: 'riviere-extraction-workflows-v1',
    label: 'extraction',
    updatedAt: '2026-11-27T11:00:00.000Z',
  }),
  fixtureIssue({
    number: 407,
    title: 'Retire old aggregate',
    state: 'OPEN',
    milestone: 'riviere-extraction-workflows-v1',
    label: 'extraction',
    updatedAt: '2026-11-28T08:30:00.000Z',
  }),
  fixtureIssue({
    number: 409,
    title: 'Load a named workflow as RiviereProject',
    state: 'OPEN',
    milestone: 'riviere-extraction-workflows-v1',
    label: 'extraction',
    updatedAt: '2026-11-28T11:00:00.000Z',
  }),
  fixtureIssue({
    number: 410,
    title: 'Emit structured run logs',
    state: 'OPEN',
    milestone: 'riviere-extraction-workflows-v1',
    label: 'extraction',
    updatedAt: '2026-11-28T11:05:00.000Z',
  }),
  fixtureIssue({
    number: 411,
    title: 'Persist workflow snapshot checkpoints',
    state: 'OPEN',
    milestone: 'riviere-extraction-workflows-v1',
    label: 'extraction',
    updatedAt: '2026-11-28T11:10:00.000Z',
  }),
  fixtureIssue({
    number: 412,
    title: 'Reject invalid workflows',
    state: 'CLOSED',
    milestone: 'riviere-extraction-workflows-v1',
    label: 'extraction',
    updatedAt: '2026-11-28T11:15:00.000Z',
  }),
  fixtureIssue({
    number: 418,
    title: 'Copy a trace as text from Éclair',
    state: 'OPEN',
    milestone: null,
    label: 'idea',
    updatedAt: '2026-11-26T10:00:00.000Z',
  }),
  fixtureIssue({
    number: 419,
    title: 'The trace view loses the zoom level after a reload',
    state: 'OPEN',
    milestone: null,
    label: 'bug',
    updatedAt: '2026-11-26T11:00:00.000Z',
  }),
  fixtureIssue({
    number: 425,
    title: 'Automated PR comments showing flow-level changes',
    state: 'OPEN',
    milestone: 'pr-architecture-diff-summaries',
    label: 'living-docs',
    updatedAt: '2026-11-28T09:45:00.000Z',
  }),
]

const PULL_REQUESTS: readonly GitHubPullRequestRecord[] = [
  fixturePullRequest({
    number: 551,
    title: 'feat(web): Living CAD shell',
    state: 'MERGED',
    closes: 501,
    reviewDecision: 'APPROVED',
    updatedAt: '2026-11-28T09:00:00.000Z',
  }),
  fixturePullRequest({
    number: 552,
    title: 'feat(web): All Epics & Planning Board',
    state: 'MERGED',
    closes: 502,
    reviewDecision: 'APPROVED',
    updatedAt: '2026-11-28T09:30:00.000Z',
  }),
  fixturePullRequest({
    number: 431,
    title: 'feat(extract-ts): load named workflow as RiviereProject',
    state: 'OPEN',
    closes: 409,
    reviewDecision: 'CHANGES_REQUESTED',
    updatedAt: '2026-11-28T11:00:00.000Z',
  }),
  fixturePullRequest({
    number: 429,
    title: 'refactor(extract-ts): retire ExtractionProject aggregate',
    state: 'OPEN',
    closes: 407,
    reviewDecision: 'REVIEW_REQUIRED',
    updatedAt: '2026-11-28T10:50:00.000Z',
  }),
  fixturePullRequest({
    number: 425,
    title: 'feat(living-docs): PR architecture diff summary comment',
    state: 'OPEN',
    closes: 425,
    reviewDecision: 'APPROVED',
    updatedAt: '2026-11-28T09:45:00.000Z',
  }),
]

/**
 * @riviere-role data-access-storage
 * The issues and pull requests a sandbox starts with, as gh prints them.
 */
export function createCanonicalIssueFixtures(): StandInGhRecords {
  return {
    issues: ISSUES,
    pullRequests: PULL_REQUESTS,
    closedMilestones: [],
    milestones: [
      'software-factory-ux',
      'riviere-extraction-workflows-v1',
      'pr-architecture-diff-summaries',
      'role-check-incremental-cache',
      'phase-12-connection-detection',
      'phase-11-metadata-extraction',
      'phase-10-typescript-extraction',
    ],
    branches: [{ name: 'main', head: 'main-1', files: [] }],
    labels: ['software-factory', 'extraction', 'living-docs', 'role-enforcement', 'bug', 'idea'],
  }
}
