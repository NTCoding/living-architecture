import type { RecordedFinding } from './run-recording'

/** @riviere-role main */
export interface StandInFinding extends Omit<RecordedFinding, 'commentId' | 'fix'> {
  /** What the agent offers to do, before the person approves it. */
  readonly offer: string
  /** What the agent says once it's done. */
  readonly done: string
}

/** @riviere-role main */
export interface StandInTicketWork {
  /** What the person has to know to approve the plan, as Markdown. */
  readonly plan: readonly string[]
  readonly findings: readonly StandInFinding[]
}

/** The comments need the ids that GitHub would give them. */
const FIRST_COMMENT = 2871200001
const ROLE_CHECK = 'packages/riviere-role-enforcement'
const WORKFLOW = 'packages/riviere-extract-ts/use-cases/src/features/workflow'

const WORK_BY_ISSUE: Readonly<Record<number, StandInTicketWork>> = {
  411: {
    plan: ['A workflow saves a file after each stage. The next run continues from the newest one.'],
    findings: [
      {
        reviewer: 'bug-scanner',
        file: `${WORKFLOW}/data-access/workflow-snapshot/workflow-snapshot-repository.ts`,
        line: 38,
        summary: 'A run that stops while it saves leaves half a file behind.',
        offer: 'I will write to a second file first and then rename it.',
        done: 'The snapshot is written to a second file first, which is then renamed.',
        inThread: true,
      },
      {
        reviewer: 'task-check',
        file: `${WORKFLOW}/commands/run-workflow.spec.ts`,
        line: null,
        summary: 'No test continues a workflow that failed in its last stage.',
        offer: 'I will add one.',
        done: 'A new test stops a workflow in `write` and starts it again.',
        inThread: true,
      },
    ],
  },
  511: {
    plan: [
      'Each package gets one hash of all its TypeScript files. The hash changes when a file is changed, added, renamed or removed.',
      'The ticket doesn’t say what happens with test files. I leave them out, because the role check doesn’t read them either.',
    ],
    findings: [
      {
        reviewer: 'bug-scanner',
        file: `${ROLE_CHECK}/domain-model/src/domain/package-fingerprint.ts`,
        line: 27,
        summary: 'The order of the files differs between macOS and Linux, and so does the hash.',
        offer: 'I will sort the files by their path first.',
        done: 'The files are sorted by their path before the hash is made.',
        inThread: true,
      },
      {
        reviewer: 'task-check',
        file: `${ROLE_CHECK}/domain-model/src/domain/package-fingerprint.spec.ts`,
        line: null,
        summary: 'No test covers a package without files.',
        offer: 'I will add one.',
        done: 'A new test hashes an empty package.',
        inThread: true,
      },
    ],
  },
  512: {
    plan: [
      'The role check saves its result for each package in `.nx/role-check/fingerprints.json`, together with the hash of the package.',
    ],
    findings: [
      {
        reviewer: 'bug-scanner',
        file: `${ROLE_CHECK}/use-cases/src/features/role-enforcement/data-access/fingerprint-store.ts`,
        line: 52,
        summary: 'Two role checks at the same time can overwrite each other’s results.',
        offer:
          'I will read the file again right before I save it, and only change my own packages.',
        done: 'The store reads the file again before it saves, and only changes its own packages.',
        inThread: true,
      },
      {
        reviewer: 'code-review',
        file: `${ROLE_CHECK}/use-cases/src/features/role-enforcement/data-access/fingerprint-store.ts`,
        line: 19,
        summary: 'The name `data` doesn’t say what is in the file.',
        offer: 'I will call it `resultByPackage`.',
        done: 'It’s called `resultByPackage` now.',
        inThread: true,
      },
    ],
  },
  513: {
    plan: [
      'The role check compares the hash of each package with the saved one. When they are the same, it uses the saved result.',
      'A saved result with a mistake is never used, so a mistake is always reported again.',
    ],
    findings: [
      {
        reviewer: 'architecture-review',
        file: `${ROLE_CHECK}/use-cases/src/features/role-enforcement/commands/run-role-enforcement.ts`,
        line: 41,
        summary: 'The command decides which packages are skipped. That is a rule of the domain.',
        offer: 'I will move the decision to `RoleEnforcementProject`.',
        done: '`RoleEnforcementProject` decides which packages are skipped.',
        inThread: true,
      },
      {
        reviewer: 'task-check',
        file: `${ROLE_CHECK}/domain-model/src/domain/role-enforcement-project.spec.ts`,
        line: null,
        summary: 'No test checks that a saved mistake is reported again.',
        offer: 'I will add one.',
        done: 'A new test saves a mistake and expects it in the next report.',
        inThread: true,
      },
    ],
  },
  515: {
    plan: ['The last line of the role check says it: “11 of 13 packages skipped, 2 checked.”'],
    findings: [
      {
        reviewer: 'code-review',
        file: 'apps/cli/src/infra/cli/presentation/role-check-report.ts',
        line: 23,
        summary: 'With 1 package the line says “1 packages”.',
        offer: 'I will write “1 package”.',
        done: 'The line says “1 package” now.',
        inThread: true,
      },
      {
        reviewer: 'task-check',
        file: 'apps/cli/src/infra/cli/presentation/role-check-report.spec.ts',
        line: null,
        summary: 'No test covers a check that skips nothing.',
        offer: 'I will add one.',
        done: 'A new test checks all 13 packages and expects “0 of 13 packages skipped”.',
        inThread: true,
      },
    ],
  },
  516: {
    plan: [
      'CI restores `.nx/role-check` before the role check and saves it afterwards.',
      'The cache belongs to a branch. A new branch starts with the cache of `main`.',
    ],
    findings: [
      {
        reviewer: 'bug-scanner',
        file: '.github/workflows/ci.yml',
        line: 64,
        summary: 'The cache is saved even when the role check fails.',
        offer: 'I will only save it after a check that passed.',
        done: 'The cache is only saved after a check that passed.',
        inThread: true,
      },
      {
        reviewer: 'task-check',
        file: '.github/workflows/ci.yml',
        line: null,
        summary: 'The ticket asks for a second run that proves the cache works. It’s missing.',
        offer: 'I will add a second run that has to skip every package.',
        done: 'CI runs the role check a second time and expects that it skips every package.',
        inThread: true,
      },
    ],
  },
}

/** A ticket that somebody made in the sandbox. Nobody can know what it is about. */
const TEST_WORK: StandInTicketWork = {
  plan: ['This is the test factory, so no agent wrote a plan for this ticket.'],
  findings: [
    {
      reviewer: 'code-review',
      file: 'README.md',
      line: 1,
      summary: 'This is an example of a finding. No agent read the code.',
      offer: 'An agent writes here what it wants to change.',
      done: 'This is an example of a fix. No agent changed the code.',
      inThread: true,
    },
    {
      reviewer: 'task-check',
      file: null,
      line: null,
      summary: 'This is a second example. It isn’t about a file.',
      offer: 'An agent writes here what it wants to change.',
      done: 'This is an example of a fix. No agent changed the code.',
      inThread: false,
    },
  ],
}

/** The comments of the person, which they can't write on GitHub for a pull request of a sandbox. */
const REVIEW_COMMENTS: readonly StandInFinding[] = [
  {
    reviewer: 'NTCoding',
    file: 'README.md',
    line: null,
    summary: 'Can you explain in the README how to use this?',
    offer: 'I will add a short section with an example.',
    done: 'The README has a new section with an example.',
    inThread: true,
  },
  {
    reviewer: 'NTCoding',
    file: null,
    line: null,
    summary: 'Please don’t shorten the names of the variables.',
    offer: 'I will write them in full in the 2 new files.',
    done: 'The names are written in full in the 2 new files.',
    inThread: false,
  },
]

/** @riviere-role main */
export function workOnTicket(issueNumber: number): StandInTicketWork {
  return WORK_BY_ISSUE[issueNumber] ?? TEST_WORK
}

/** @riviere-role main */
export function reviewComments(): readonly StandInFinding[] {
  return REVIEW_COMMENTS
}

/**
 * The findings as a round records them.
 * @riviere-role main
 */
export function recordedFindings(findings: readonly StandInFinding[]): readonly RecordedFinding[] {
  return findings.map(({ reviewer, file, line, summary, inThread, done }, position) => ({
    reviewer,
    file,
    line,
    summary,
    inThread,
    commentId: FIRST_COMMENT + position,
    fix: { outcome: 'addressed', response: done },
  }))
}
