import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  acceptedStageDraft,
  firstPersonAcceptanceLineIn,
  missingCitedPathIn,
  repositoryPathsUnder,
  StageAcceptanceLineIsFirstPerson,
  StageDraftCitesMissingPath,
  type RepositoryPaths,
} from './stage-draft-acceptance'
import type { StageDraftBriefing } from './stage-writing'

const REPOSITORY_ROOT = path.resolve(import.meta.dirname, '../../..')
const CITES_NOTHING: RepositoryPaths = { pathExists: () => false }

const OBJECTIVES = ['# problem-definition', '', '### W1 — Who', 'The people affected.'].join('\n')

const ANSWERS_SENT = [
  {
    id: 'what-wrong',
    round: 1,
    question: 'What goes wrong there?',
    why: 'The draft names the problem.',
    answer: 'Nothing says which epic waits on me, so I open every one.',
    answeredAt: '2026-11-29T09:01:00.000Z',
  },
]

function problemDefinitionBriefing(): StageDraftBriefing {
  return {
    stage: 'problem-definition',
    objectives: OBJECTIVES,
    approvalChecks: undefined,
    approvedArtefacts: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once, so the one that needs work is lost.',
    answeredQuestions: ANSWERS_SENT,
  }
}

function deliveryPlanBriefing(): StageDraftBriefing {
  return { ...problemDefinitionBriefing(), stage: 'delivery-planning' }
}

function acceptancePlan(...acceptanceLines: readonly string[]): string {
  return [
    '# A board nobody can read',
    '',
    '### M1: The waiting state on the epic',
    '',
    '#### D1.1: Read the waiting state',
    '',
    '- Acceptance criteria:',
    ...acceptanceLines.map((line) => `  - ${line}`),
    '',
  ].join('\n')
}

const PROBLEM_DRAFT = [
  '# A board nobody can read',
  '',
  '## Affected maintainer',
  '',
  'The maintainer opens every epic one by one because nothing marks what is waiting.',
  '',
].join('\n')

const DRAFT_THAT_CITES_A_MISSING_RECORD = [
  PROBLEM_DRAFT,
  'Deferred work is recorded at `project-memory/ideas/nobody-created-this/`.',
  '',
].join('\n')

describe('repositoryPathsUnder', () => {
  it.each(['package.json', 'docs/architecture/adr'])('finds %s in the repository', (existing) => {
    expect(repositoryPathsUnder(REPOSITORY_ROOT).pathExists(existing)).toBe(true)
  })

  it('does not find a path that the repository does not have', () => {
    const paths = repositoryPathsUnder(REPOSITORY_ROOT)

    expect(paths.pathExists('project-memory/ideas/design-stage-waiting-visibility/')).toBe(false)
  })
})

describe('missingCitedPathIn', () => {
  it('returns a missing directory in backticks with the line that cites it', () => {
    const line = 'Deferred work is recorded at `project-memory/ideas/nobody-created-this/` today.'

    expect(missingCitedPathIn(`## Deferred work\n\n${line}\n`, CITES_NOTHING)).toStrictEqual({
      path: 'project-memory/ideas/nobody-created-this/',
      line,
    })
  })

  it('returns a missing file in backticks with the line that cites it', () => {
    expect(
      missingCitedPathIn('See the file `docs/architecture/adr/ADR-999.md` for why.', CITES_NOTHING),
    ).toStrictEqual({
      path: 'docs/architecture/adr/ADR-999.md',
      line: 'See the file `docs/architecture/adr/ADR-999.md` for why.',
    })
  })

  it('returns a missing path without backticks with the line that cites it', () => {
    expect(
      missingCitedPathIn(
        'Deferred work is recorded at project-memory/ideas/left-out/',
        CITES_NOTHING,
      ),
    ).toStrictEqual({
      path: 'project-memory/ideas/left-out/',
      line: 'Deferred work is recorded at project-memory/ideas/left-out/',
    })
  })

  it('returns undefined when the repository has the cited path', () => {
    const paths: RepositoryPaths = {
      pathExists: (repositoryPath) => repositoryPath === 'docs/architecture/adr/',
    }

    expect(missingCitedPathIn('See `docs/architecture/adr/` for the reasoning.', paths)).toBe(
      undefined,
    )
  })

  it('returns undefined for words with a slash such as and/or', () => {
    const prose = 'A board for the maintainer and/or the reviewer, read 24/7, in two/three ways.'

    expect(missingCitedPathIn(prose, CITES_NOTHING)).toBe(undefined)
  })

  it('returns undefined for a web address', () => {
    expect(
      missingCitedPathIn('The board is at https://example.com/epics/board for now.', CITES_NOTHING),
    ).toBe(undefined)
  })
})

describe('firstPersonAcceptanceLineIn', () => {
  it('returns a first-person acceptance line with the heading of its deliverable', () => {
    expect(
      firstPersonAcceptanceLineIn(acceptancePlan('Do not plan on two of us every morning.')),
    ).toStrictEqual({
      deliverable: 'D1.1: Read the waiting state',
      line: 'Do not plan on two of us every morning.',
    })
  })

  it.each([
    'I open every epic one by one.',
    'We plan two people on it.',
    'My morning is lost.',
    'Our board stays unread.',
    'Nobody tells us what waits.',
  ])('returns the acceptance line "%s"', (acceptanceLine) => {
    expect(firstPersonAcceptanceLineIn(acceptancePlan(acceptanceLine))).toStrictEqual({
      deliverable: 'D1.1: Read the waiting state',
      line: acceptanceLine,
    })
  })

  it('returns undefined for acceptance lines in the third person', () => {
    expect(
      firstPersonAcceptanceLineIn(
        acceptancePlan(
          'The board marks the epic waiting on its maintainer.',
          'Your board stays unread.',
        ),
      ),
    ).toBe(undefined)
  })

  it('returns undefined for a deliverable without acceptance criteria', () => {
    const planWithoutAcceptance = [
      '# A board nobody can read',
      '',
      '### M1: The waiting state on the epic',
      '',
      '#### D1.1: Read the waiting state',
      '',
      'The board marks the epic waiting on its maintainer, and I read it first.',
      '',
    ].join('\n')

    expect(firstPersonAcceptanceLineIn(planWithoutAcceptance)).toBe(undefined)
  })

  it('returns undefined for a first-person sentence after the list of acceptance criteria', () => {
    const planWithProseBelowTheList = [
      '# A board nobody can read',
      '',
      '### M1: The waiting state on the epic',
      '',
      '#### D1.1: Read the waiting state',
      '',
      '- Acceptance criteria:',
      '  - The board marks the epic waiting on its maintainer.',
      '',
      'I open it first, which is why this line is not an acceptance line.',
      '',
    ].join('\n')

    expect(firstPersonAcceptanceLineIn(planWithProseBelowTheList)).toBe(undefined)
  })

  it('returns the heading of the second deliverable for its first-person line', () => {
    const planWithTwoDeliverables = [
      '# A board nobody can read',
      '',
      '### M1: The waiting state on the epic',
      '',
      '#### D1.1: Read the waiting state',
      '',
      '- Acceptance criteria:',
      '  - The board marks the epic waiting on its maintainer.',
      '',
      '#### D1.2: Show the waiting state',
      '',
      '- Acceptance criteria:',
      '  - I see the waiting epic first.',
      '',
    ].join('\n')

    expect(firstPersonAcceptanceLineIn(planWithTwoDeliverables)).toStrictEqual({
      deliverable: 'D1.2: Show the waiting state',
      line: 'I see the waiting epic first.',
    })
  })
})

describe('acceptedStageDraft', () => {
  it('throws StageDraftCitesMissingPath for a draft that cites a missing record', () => {
    expect(() =>
      acceptedStageDraft(
        problemDefinitionBriefing(),
        DRAFT_THAT_CITES_A_MISSING_RECORD,
        CITES_NOTHING,
      ),
    ).toThrow(StageDraftCitesMissingPath)
  })

  it('states the stage of the draft that cites a missing record', () => {
    expect(() =>
      acceptedStageDraft(
        problemDefinitionBriefing(),
        DRAFT_THAT_CITES_A_MISSING_RECORD,
        CITES_NOTHING,
      ),
    ).toThrow('The problem-definition draft names a repository path that does not exist')
  })

  it('throws StageAcceptanceLineIsFirstPerson for a first-person acceptance line', () => {
    const refusal = (): string =>
      acceptedStageDraft(
        deliveryPlanBriefing(),
        acceptancePlan('Do not plan on two of us every morning.'),
        CITES_NOTHING,
      )

    expect(refusal).toThrow(StageAcceptanceLineIsFirstPerson)
  })

  it('returns a draft that cites no path unchanged', () => {
    expect(acceptedStageDraft(problemDefinitionBriefing(), PROBLEM_DRAFT, CITES_NOTHING)).toBe(
      PROBLEM_DRAFT,
    )
  })
})
