import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  acceptedStageDraft,
  missingCitedPathIn,
  repositoryPathsUnder,
  StageAcceptanceLineIsFirstPerson,
  StageDeliverableCodeIsRepeated,
  StageDraftCitesMissingPath,
  type RepositoryPaths,
} from './stage-draft-acceptance'
import type { StageDraftBriefing } from './stage-writing'

const REPOSITORY_ROOT = path.resolve(import.meta.dirname, '../../..')
const CITES_NOTHING: RepositoryPaths = {
  pathExists: () => false,
  markdownAt: () => undefined,
}

const STAGE_RULES = ['# problem-definition', '', '### W1 — Who', 'The people affected.'].join('\n')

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
    stageRules: STAGE_RULES,
    sharedRules: '# Rules for every stage\n',
    interviewRules: '# Interviewing\n',
    approvedArtefacts: [],
    paths: [],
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

describe('repositoryPathsUnder.markdownAt', () => {
  it('returns the text of a Markdown file in the repository', () => {
    expect(repositoryPathsUnder(REPOSITORY_ROOT).markdownAt('AGENTS.md')).toContain(
      '# living-architecture',
    )
  })

  it.each([
    { file: 'a file outside the repository', repositoryPath: '../elsewhere/AGENTS.md' },
    { file: 'a file that is not Markdown', repositoryPath: 'package.json' },
    { file: 'a file that does not exist', repositoryPath: 'nobody-wrote-this.md' },
  ])('returns nothing for $file', ({ repositoryPath }) => {
    expect(repositoryPathsUnder(REPOSITORY_ROOT).markdownAt(repositoryPath)).toBeUndefined()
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
      ...CITES_NOTHING,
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

describe('acceptedStageDraft for a delivery plan', () => {
  function accept(draft: string): string {
    return acceptedStageDraft(deliveryPlanBriefing(), draft, CITES_NOTHING)
  }

  it.each([
    'Do not plan on two of us every morning.',
    'I open every epic one by one.',
    'We plan two people on it.',
    'My morning is lost.',
    'Our board stays unread.',
    'Nobody tells us what waits.',
  ])('refuses the acceptance line “%s”', (line) => {
    expect(() => accept(acceptancePlan(line))).toThrow(
      new StageAcceptanceLineIsFirstPerson({ deliverable: 'D1.1: Read the waiting state', line }),
    )
  })

  it('accepts acceptance lines in the third person', () => {
    const plan = acceptancePlan(
      'The board marks the epic waiting on its maintainer.',
      'Your board stays unread.',
    )

    expect(accept(plan)).toBe(plan)
  })

  it('accepts a first-person sentence outside the acceptance criteria', () => {
    const plan = `${acceptancePlan('The board marks the waiting epic.')}\nI open it first.\n`

    expect(accept(plan)).toBe(plan)
  })

  it('states the deliverable of a first-person line in the second deliverable', () => {
    const plan = [
      acceptancePlan('The board marks the waiting epic.'),
      '#### D1.2: Show the waiting state',
      '',
      '- Acceptance criteria:',
      '  - I see the waiting epic first.',
      '',
    ].join('\n')

    expect(() => accept(plan)).toThrow('deliverable D1.2: Show the waiting state')
  })

  it('refuses two deliverables with the same code', () => {
    const plan = `${acceptancePlan('The board marks the waiting epic.')}\n#### D1.1: Show it\n`

    expect(() => accept(plan)).toThrow(new StageDeliverableCodeIsRepeated('D1.1'))
  })

  it('accepts a path that is not in the repository yet', () => {
    const plan = acceptancePlan('The board reads `apps/web/src/waiting-epic.ts`.')

    expect(accept(plan)).toBe(plan)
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

  it('returns a draft that cites no path unchanged', () => {
    expect(acceptedStageDraft(problemDefinitionBriefing(), PROBLEM_DRAFT, CITES_NOTHING)).toBe(
      PROBLEM_DRAFT,
    )
  })
})
