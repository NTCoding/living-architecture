import { describe, expect, it } from 'vitest'
import { githubChecks } from './__fixtures__/build-workflow-test-fixtures'
import { WaitForGithubChecks } from './wait-for-github-checks'

const request = { pullRequestNumber: 549, commitSha: 'aaa111', runAgain: false }

/** Every look sees the next checks, and the last ones stay. */
function checksAfterEachLook(...seen: readonly unknown[]) {
  const looks: unknown[] = []
  const events: string[] = []
  const command = new WaitForGithubChecks({
    readChecks: async () => {
      looks.push(seen[Math.min(looks.length, seen.length - 1)])
      return looks.at(-1)
    },
    runFailedChecksAgain: async (urls) => {
      events.push(`runs ${urls.join(' and ')} again`)
    },
    wait: async (seconds) => {
      events.push(`waits ${String(seconds)} seconds`)
    },
  })
  return { looks, events, command }
}

describe('WaitForGithubChecks', () => {
  it('returns that every check passed', async () => {
    const { command } = checksAfterEachLook(githubChecks({ main: 'passed' }))

    expect(await command.execute(request)).toStrictEqual({
      status: 'passed',
      failed: [],
      running: [],
    })
  })

  it('returns the checks that failed', async () => {
    const { command } = checksAfterEachLook(githubChecks({ main: 'failed', knip: 'passed' }))

    expect(await command.execute(request)).toStrictEqual({
      status: 'failed',
      failed: [{ name: 'main', url: 'https://github.test/checks/main' }],
      running: [],
    })
  })

  it('waits until every check has finished', async () => {
    const { command } = checksAfterEachLook(
      githubChecks({ main: 'running', knip: 'failed' }),
      githubChecks({ main: 'passed', knip: 'failed' }),
    )

    expect(await command.execute(request)).toMatchObject({
      status: 'failed',
      failed: [{ name: 'knip' }],
    })
  })

  it('looks until nothing changes for four looks, because some checks start late', async () => {
    const { command, looks } = checksAfterEachLook(
      githubChecks({ main: 'passed' }),
      githubChecks({ main: 'passed' }),
      githubChecks({ main: 'passed', SonarCloud: 'failed' }),
    )

    expect([await command.execute(request), looks.length]).toStrictEqual([
      expect.objectContaining({ status: 'failed' }),
      6,
    ])
  })

  it('waits fifteen seconds before it looks again', async () => {
    const { command, events } = checksAfterEachLook(githubChecks({ main: 'passed' }))

    await command.execute(request)

    expect(events).toStrictEqual(['waits 15 seconds', 'waits 15 seconds', 'waits 15 seconds'])
  })

  it('returns that there are no checks after five minutes', async () => {
    const { command, looks } = checksAfterEachLook(githubChecks({}))

    expect([await command.execute(request), looks.length]).toStrictEqual([
      { status: 'none', failed: [], running: [] },
      20,
    ])
  })

  it('returns the checks that still run after an hour', async () => {
    const { command, looks } = checksAfterEachLook(githubChecks({ main: 'running' }))

    expect([await command.execute(request), looks.length]).toStrictEqual([
      { status: 'running', failed: [], running: ['main'] },
      240,
    ])
  })

  it('does not wait for the checks of a pull request with conflicts', async () => {
    const { command, looks } = checksAfterEachLook(githubChecks({ main: 'running' }, true))

    expect([await command.execute(request), looks.length]).toStrictEqual([
      { status: 'conflicts', failed: [], running: ['main'] },
      1,
    ])
  })

  it('runs the failed checks again before it looks', async () => {
    const { command, events } = checksAfterEachLook(
      githubChecks({ main: 'failed' }),
      githubChecks({ main: 'passed' }),
    )

    const { status } = await command.execute({ ...request, runAgain: true })

    expect([status, ...events.slice(0, 2)]).toStrictEqual([
      'passed',
      'runs https://github.test/checks/main again',
      'waits 15 seconds',
    ])
  })
})
