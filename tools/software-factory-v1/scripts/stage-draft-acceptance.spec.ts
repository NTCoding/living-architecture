import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  acceptedStageDraft,
  missingCitedPathIn,
  repositoryPathsUnder,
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

const PROBLEM_DRAFT = [
  '# A board nobody can read',
  '',
  '## Affected maintainer',
  '',
  'The maintainer opens every epic one by one because nothing marks what is waiting.',
  '',
].join('\n')

describe('repositoryPathsUnder', () => {
  it('holds the paths the repository it is read from has', () => {
    const paths = repositoryPathsUnder(REPOSITORY_ROOT)

    expect(paths.pathExists('package.json')).toBe(true)
    expect(paths.pathExists('docs/architecture/adr')).toBe(true)
  })

  it('holds no path the repository it is read from does not have', () => {
    const paths = repositoryPathsUnder(REPOSITORY_ROOT)

    expect(paths.pathExists('project-memory/ideas/design-stage-waiting-visibility/')).toBe(false)
  })
})

describe('missingCitedPathIn', () => {
  it('finds a directory a draft cites in backticks with a trailing slash, and quotes its line', () => {
    const line = 'Deferred work is recorded at `project-memory/ideas/nobody-created-this/` today.'

    expect(missingCitedPathIn(`## Deferred work\n\n${line}\n`, CITES_NOTHING)).toStrictEqual({
      path: 'project-memory/ideas/nobody-created-this/',
      line,
    })
  })

  it('finds a file a draft cites in backticks, because nobody wrote it', () => {
    expect(
      missingCitedPathIn('See the file `docs/architecture/adr/ADR-999.md` for why.', CITES_NOTHING),
    ).toStrictEqual({
      path: 'docs/architecture/adr/ADR-999.md',
      line: 'See the file `docs/architecture/adr/ADR-999.md` for why.',
    })
  })

  it('finds a bare path a draft cites without backticks', () => {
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

  it('keeps a draft whose cited path the repository has', () => {
    const paths: RepositoryPaths = {
      pathExists: (repositoryPath) => repositoryPath === 'docs/architecture/adr/',
    }

    expect(missingCitedPathIn('See `docs/architecture/adr/` for the reasoning.', paths)).toBe(
      undefined,
    )
  })

  it('reads no path out of slashes that name nothing, such as "and/or" or "24/7"', () => {
    const prose = 'A board for the maintainer and/or the reviewer, read 24/7, in two/three ways.'

    expect(missingCitedPathIn(prose, CITES_NOTHING)).toBe(undefined)
  })

  it('reads no path out of a web address', () => {
    expect(
      missingCitedPathIn('The board is at https://example.com/epics/board for now.', CITES_NOTHING),
    ).toBe(undefined)
  })
})

describe('acceptedStageDraft', () => {
  it('refuses a prose draft that cites a record the repository does not have', () => {
    const citingDraft = [
      PROBLEM_DRAFT,
      'Deferred work is recorded at `project-memory/ideas/nobody-created-this/`.',
      '',
    ].join('\n')

    const refusal = (): string =>
      acceptedStageDraft(problemDefinitionBriefing(), citingDraft, CITES_NOTHING)

    expect(refusal).toThrow(StageDraftCitesMissingPath)
    expect(refusal).toThrow(
      'The problem-definition draft names a repository path that does not exist',
    )
  })

  it('keeps a prose draft that cites nothing the repository does not have', () => {
    expect(acceptedStageDraft(problemDefinitionBriefing(), PROBLEM_DRAFT, CITES_NOTHING)).toBe(
      PROBLEM_DRAFT,
    )
  })
})
