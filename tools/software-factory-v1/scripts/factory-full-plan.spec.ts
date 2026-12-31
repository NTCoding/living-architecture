import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  MissingPortValue,
  MissingRunShape,
  MissingWebPortValue,
  UnreadableAgentChoice,
  UnreadableDataSource,
  UnreadableIssueStore,
  UnreadablePort,
  UnreadableWebPort,
  factoryFullPlanOf,
} from './factory-full-plan'
import { SANDBOX_ARTIFACTS_DIRECTORY, SANDBOX_DIRECTORY } from './seed-sandbox'

const FACTORY_DIRECTORY = path.resolve(process.cwd(), 'tools/software-factory-v1')
const LIVE_ARTIFACTS_DIRECTORY = path.join(FACTORY_DIRECTORY, 'artifacts/planning/PRDs')
const SCRIPTED_SANDBOX_JSON_RUN: readonly string[] = [
  '--agent=pi',
  '--data=sandbox',
  '--issues=json',
]
const CONNECTED_SANDBOX_JSON_RUN: readonly string[] = [
  '--agent=connected',
  '--data=sandbox',
  '--issues=json',
]
const SCRIPTED_REAL_JSON_RUN: readonly string[] = ['--agent=pi', '--data=real', '--issues=json']
const SCRIPTED_SANDBOX_GITHUB_RUN: readonly string[] = [
  '--agent=pi',
  '--data=sandbox',
  '--issues=github',
]

function planOf(argv: readonly string[]) {
  return factoryFullPlanOf({ argv })
}

describe('factoryFullPlanOf', () => {
  it('plans pi, the sandbox and JSON issues for --agent=pi --data=sandbox --issues=json', () => {
    expect(planOf(SCRIPTED_SANDBOX_JSON_RUN)).toStrictEqual({
      port: 4848,
      webPort: 5179,
      sandboxDirectory: SANDBOX_DIRECTORY,
      artifactsDirectory: SANDBOX_ARTIFACTS_DIRECTORY,
      agent: 'pi',
      data: 'sandbox',
      issues: 'json',
      webAppDelivery: 'source',
    })
  })

  it('plans the connected agent for --agent=connected', () => {
    expect(planOf(CONNECTED_SANDBOX_JSON_RUN)).toStrictEqual({
      port: 4848,
      webPort: 5179,
      sandboxDirectory: SANDBOX_DIRECTORY,
      artifactsDirectory: SANDBOX_ARTIFACTS_DIRECTORY,
      agent: 'connected',
      data: 'sandbox',
      issues: 'json',
      webAppDelivery: 'source',
    })
  })

  it('plans the real PRDs for --data=real', () => {
    expect(planOf(SCRIPTED_REAL_JSON_RUN)).toStrictEqual({
      port: 4848,
      webPort: 5179,
      sandboxDirectory: SANDBOX_DIRECTORY,
      artifactsDirectory: LIVE_ARTIFACTS_DIRECTORY,
      agent: 'pi',
      data: 'real',
      issues: 'json',
      webAppDelivery: 'source',
    })
  })

  it('plans GitHub issues for --issues=github', () => {
    expect(planOf(SCRIPTED_SANDBOX_GITHUB_RUN)).toStrictEqual({
      port: 4848,
      webPort: 5179,
      sandboxDirectory: SANDBOX_DIRECTORY,
      artifactsDirectory: SANDBOX_ARTIFACTS_DIRECTORY,
      agent: 'pi',
      data: 'sandbox',
      issues: 'github',
      webAppDelivery: 'source',
    })
  })

  it('plans the connected agent, the real PRDs and GitHub issues for --live', () => {
    expect(planOf(['--live'])).toStrictEqual({
      port: 4848,
      webPort: 5179,
      sandboxDirectory: SANDBOX_DIRECTORY,
      artifactsDirectory: LIVE_ARTIFACTS_DIRECTORY,
      agent: 'connected',
      data: 'real',
      issues: 'github',
      webAppDelivery: 'source',
    })
  })

  it('serves the page on port 5179 without --web-port', () => {
    expect(planOf(['--live']).webPort).toBe(5179)
  })

  it('serves the page on the port in --web-port', () => {
    expect(planOf(['--live', '--web-port', '5181']).webPort).toBe(5181)
  })

  it.each(['eighty', '0', '-2'])('throws UnreadableWebPort for --web-port %s', (webPort) => {
    expect(() => planOf(['--live', '--web-port', webPort])).toThrow(new UnreadableWebPort(webPort))
  })

  it('throws MissingWebPortValue when --web-port has no value', () => {
    expect(() => planOf(['--live', '--web-port'])).toThrow(new MissingWebPortValue())
  })

  it('serves the sources without --release', () => {
    expect(planOf(['--live']).webAppDelivery).toBe('source')
  })

  it('serves the released bundle with --release', () => {
    expect(planOf(['--live', '--release']).webAppDelivery).toBe('release')
  })

  it('keeps the agent, the data and the issues of a run with --release', () => {
    const plan = planOf([...SCRIPTED_SANDBOX_JSON_RUN, '--release'])
    expect(plan).toStrictEqual({
      port: 4848,
      webPort: 5179,
      sandboxDirectory: SANDBOX_DIRECTORY,
      artifactsDirectory: SANDBOX_ARTIFACTS_DIRECTORY,
      agent: 'pi',
      data: 'sandbox',
      issues: 'json',
      webAppDelivery: 'release',
    })
  })

  it.each([
    { run: 'no switch', argv: [] },
    { run: 'only --port', argv: ['--port', '4952'] },
    { run: 'only --agent', argv: ['--agent=pi'] },
    { run: 'no --issues', argv: ['--agent=pi', '--data=sandbox'] },
    { run: 'no --agent', argv: ['--data=sandbox', '--issues=json'] },
    { run: '--live and --agent', argv: ['--live', '--agent=connected'] },
    { run: '--live and --data', argv: ['--live', '--data=real'] },
    { run: '--live and --issues', argv: ['--live', '--issues=github'] },
    { run: '--live and all three switches', argv: ['--live', ...SCRIPTED_SANDBOX_JSON_RUN] },
  ])('throws MissingRunShape for a run with $run', ({ argv }) => {
    expect(() => planOf(argv)).toThrow(new MissingRunShape())
  })

  it('states the two shapes of a run in the MissingRunShape message', () => {
    expect(() => planOf([])).toThrow(
      'Name the run as either --live on its own, which sets --agent=connected, --data=real and --issues=github, or as all three of --agent=<connected|pi>, --data=<sandbox|real> and --issues=<json|github>.',
    )
  })

  it('plans the port in --port', () => {
    expect(planOf(['--live', '--port', '4952']).port).toBe(4952)
  })

  it.each([
    {
      argv: ['--agent=wat', '--data=sandbox', '--issues=json'],
      refusal: new UnreadableAgentChoice('wat'),
    },
    {
      argv: ['--agent=pi', '--data=seeded', '--issues=json'],
      refusal: new UnreadableDataSource('seeded'),
    },
    {
      argv: ['--agent=pi', '--data=sandbox', '--issues=jira'],
      refusal: new UnreadableIssueStore('jira'),
    },
    {
      argv: ['--agent=', '--data=sandbox', '--issues=json'],
      refusal: new UnreadableAgentChoice(''),
    },
  ])('throws $refusal.name for the switches $argv', ({ argv, refusal }) => {
    expect(() => planOf(argv)).toThrow(refusal)
  })

  it.each([
    {
      argv: ['--agent=wat', '--data=sandbox', '--issues=json'],
      message: '--agent must be either connected or pi, and "wat" is neither.',
    },
    {
      argv: ['--agent=pi', '--data=seeded', '--issues=json'],
      message: '--data must be either sandbox or real, and "seeded" is neither.',
    },
    {
      argv: ['--agent=pi', '--data=sandbox', '--issues=jira'],
      message: '--issues must be either json or github, and "jira" is neither.',
    },
  ])('states that $message', ({ argv, message }) => {
    expect(() => planOf(argv)).toThrow(message)
  })

  it('throws MissingPortValue when --port has no value', () => {
    expect(() => planOf(['--live', '--port'])).toThrow(new MissingPortValue())
  })

  it('throws UnreadablePort for --port forty', () => {
    expect(() => planOf(['--live', '--port', 'forty'])).toThrow(new UnreadablePort('forty'))
  })
})
