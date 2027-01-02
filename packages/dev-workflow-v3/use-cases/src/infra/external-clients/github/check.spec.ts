import { describe, expect, it } from 'vitest'
import { fakeCommands } from '../process/__fixtures__/command-test-fixtures'
import { answered } from './__fixtures__/github-test-fixtures'
import { readGithubCheckLog, readGithubPullRequestChecks, rerunGithubFailedJobs } from './check'

const commit = { workingDirectory: '/repo', pullRequestNumber: 608, commitSha: 'aaa111' }

const JOB_PAGE = 'https://github.test/actions/runs/21/job/42'

function jobRun(overrides: Readonly<Record<string, unknown>> = {}) {
  return {
    __typename: 'CheckRun',
    name: 'main',
    workflowName: 'CI',
    status: 'COMPLETED',
    conclusion: 'SUCCESS',
    startedAt: '2026-12-31T10:00:00Z',
    detailsUrl: JOB_PAGE,
    ...overrides,
  }
}

function serviceStatus(state: string) {
  return {
    __typename: 'StatusContext',
    context: 'CodeRabbit',
    state,
    startedAt: '2026-12-31T10:00:00Z',
    targetUrl: 'https://coderabbit.test',
  }
}

async function checksFrom(
  statusCheckRollup: readonly unknown[],
  overrides: Readonly<Record<string, unknown>> = {},
) {
  const runCommand = fakeCommands([
    answered({ headRefOid: 'aaa111', mergeable: 'MERGEABLE', statusCheckRollup, ...overrides }),
  ])
  return await readGithubPullRequestChecks(runCommand, commit)
}

describe('readGithubPullRequestChecks', () => {
  it('returns a check with its page', async () => {
    expect(await checksFrom([jobRun()])).toStrictEqual({
      hasConflicts: false,
      checks: [{ name: 'main', state: 'passed', url: JOB_PAGE }],
    })
  })

  it.each([
    ['COMPLETED', 'SUCCESS', 'passed'],
    ['COMPLETED', 'NEUTRAL', 'passed'],
    ['COMPLETED', 'SKIPPED', 'passed'],
    ['COMPLETED', 'FAILURE', 'failed'],
    ['COMPLETED', 'CANCELLED', 'failed'],
    ['IN_PROGRESS', '', 'running'],
    ['QUEUED', '', 'running'],
  ])(
    'reads a job with the status %s and the conclusion "%s" as %s',
    async (status, conclusion, state) => {
      expect(await checksFrom([jobRun({ status, conclusion })])).toMatchObject({
        checks: [{ state }],
      })
    },
  )

  it.each([
    ['SUCCESS', 'passed'],
    ['FAILURE', 'failed'],
    ['ERROR', 'failed'],
    ['PENDING', 'running'],
    ['EXPECTED', 'running'],
  ])('reads the status %s of another service as %s', async (written, state) => {
    expect(await checksFrom([serviceStatus(written)])).toMatchObject({
      checks: [{ name: 'CodeRabbit', state, url: 'https://coderabbit.test' }],
    })
  })

  it('returns the newest result of a job that ran twice', async () => {
    const first = jobRun({ conclusion: 'FAILURE' })
    const second = jobRun({ startedAt: '2026-12-31T11:00:00Z' })

    expect(await checksFrom([first, second])).toMatchObject({ checks: [{ state: 'passed' }] })
  })

  it('returns both jobs when two workflows use the same name', async () => {
    const other = jobRun({ workflowName: 'Docs', startedAt: '2026-12-31T11:00:00Z' })

    expect((await checksFrom([jobRun(), other])).checks).toHaveLength(2)
  })

  it('returns no checks while GitHub still shows another commit', async () => {
    expect(
      await checksFrom([jobRun()], { headRefOid: 'bbb222', mergeable: 'CONFLICTING' }),
    ).toStrictEqual({ hasConflicts: false, checks: [] })
  })

  it('returns that the pull request has conflicts', async () => {
    expect(await checksFrom([], { mergeable: 'CONFLICTING' })).toStrictEqual({
      hasConflicts: true,
      checks: [],
    })
  })
})

describe('readGithubCheckLog', () => {
  const log = (...lines: readonly string[]) => ({
    stdout: lines
      .map((line) => `main\tUNKNOWN STEP\t2026-12-31T23:04:24.2133838Z ${line}`)
      .join('\n'),
    stderr: '',
    exitCode: 0,
  })

  const job = {
    workingDirectory: '/repo',
    commitSha: 'aaa111',
    check: { name: 'main', url: JOB_PAGE },
  }

  it('returns the log of a job until its last error', async () => {
    const runCommand = fakeCommands([
      log(
        'pnpm verify',
        '\u001B[31m1 test failed\u001B[0m',
        '##[error]Exit code 1.',
        'Cleaning up',
      ),
    ])

    expect(await readGithubCheckLog(runCommand, job)).toBe(
      'pnpm verify\n1 test failed\n##[error]Exit code 1.',
    )
  })

  it('returns the whole log when no line is an error', async () => {
    const runCommand = fakeCommands([log('pnpm verify', 'The runner lost its connection.')])

    expect(await readGithubCheckLog(runCommand, job)).toBe(
      'pnpm verify\nThe runner lost its connection.',
    )
  })

  it('asks for the steps of the job that failed', async () => {
    const runCommand = fakeCommands([log('pnpm verify')])

    await readGithubCheckLog(runCommand, job)

    expect(runCommand.requests[0]?.arguments).toStrictEqual([
      'run',
      'view',
      '--job',
      '42',
      '--log-failed',
    ])
  })

  it('returns an empty text when GitHub removed the log', async () => {
    const runCommand = fakeCommands([{ stdout: '', stderr: 'log not found', exitCode: 1 }])

    expect(await readGithubCheckLog(runCommand, job)).toBe('')
  })

  const service = {
    ...job,
    check: { name: 'SonarCloud Code Analysis', url: 'https://sonar.test/dashboard' },
  }

  it('returns what another service reported', async () => {
    const runCommand = fakeCommands([
      answered({
        check_runs: [{ id: 7, output: { title: 'Gate failed', summary: '1 new issue' } }],
      }),
      answered([{ path: 'src/order.ts', start_line: 12, message: 'Remove this unused import.' }]),
    ])

    expect(await readGithubCheckLog(runCommand, service)).toBe(
      'Gate failed\nsrc/order.ts:12 Remove this unused import.\n1 new issue',
    )
  })

  it('asks for the report and the annotations of the other service', async () => {
    const runCommand = fakeCommands([
      answered({ check_runs: [{ id: 7, output: { title: null, summary: null } }] }),
      answered([]),
    ])

    await readGithubCheckLog(runCommand, service)

    expect(runCommand.requests.map((request) => request.arguments[1])).toStrictEqual([
      'repos/{owner}/{repo}/commits/aaa111/check-runs?check_name=SonarCloud%20Code%20Analysis',
      'repos/{owner}/{repo}/check-runs/7/annotations',
    ])
  })

  it('returns an empty text when the other service has no report', async () => {
    const runCommand = fakeCommands([answered({ check_runs: [] })])

    expect(await readGithubCheckLog(runCommand, service)).toBe('')
  })
})

describe('rerunGithubFailedJobs', () => {
  it('starts the failed jobs of every workflow run once', async () => {
    const done = { stdout: '', stderr: '', exitCode: 0 }
    const runCommand = fakeCommands([done, done])

    await rerunGithubFailedJobs(runCommand, {
      workingDirectory: '/repo',
      urls: [
        JOB_PAGE,
        'https://github.test/actions/runs/21/job/43',
        'https://github.test/actions/runs/22/job/44',
        'https://sonar.test/dashboard',
      ],
    })

    expect(runCommand.requests.map((request) => request.arguments)).toStrictEqual([
      ['run', 'rerun', '21', '--failed'],
      ['run', 'rerun', '22', '--failed'],
    ])
  })
})
