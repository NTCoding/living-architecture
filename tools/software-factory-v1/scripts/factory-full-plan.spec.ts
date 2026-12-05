import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  MissingArtifactsDirectoryValue,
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

function temporaryDirectory(): string {
  return mkdtempSync(path.join(tmpdir(), 'factory-full-'))
}

function planOf(argv: readonly string[]) {
  return factoryFullPlanOf({ argv })
}

describe('factoryFullPlanOf', () => {
  it('plans the pi run in the sandbox it seeds when the run names all three switches', () => {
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

  it('leaves the agent to the person when the agent switch is the only connected one', () => {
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

  it('reads the real PRDs when the data switch is the only real one', () => {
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

  it('opens the tickets in GitHub when the issues switch is the only real one', () => {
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

  it('takes --live as all three switches at once, on the connected agent', () => {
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

  it('serves the page on 5179 unless the run names another port', () => {
    expect(planOf(['--live']).webPort).toBe(5179)
    expect(planOf(['--live', '--web-port', '5181']).webPort).toBe(5181)
  })

  it('refuses a page port that is not a positive whole number', () => {
    expect(() => planOf(['--live', '--web-port', 'eighty'])).toThrow(
      new UnreadableWebPort('eighty'),
    )
    expect(() => planOf(['--live', '--web-port', '0'])).toThrow(new UnreadableWebPort('0'))
    expect(() => planOf(['--live', '--web-port', '-2'])).toThrow(new UnreadableWebPort('-2'))
  })

  it('refuses a page port flag with no value', () => {
    expect(() => planOf(['--live', '--web-port'])).toThrow(new MissingWebPortValue())
  })

  it('refuses a run that names no switch at all', () => {
    expect(() => planOf([])).toThrow(new MissingRunShape())
    expect(() => planOf(['--port', '4952'])).toThrow(new MissingRunShape())
  })

  it('serves the sources unless the run asks for the released bundle', () => {
    expect(planOf(['--live']).webAppDelivery).toBe('source')
  })

  it('serves the released bundle when the run names --release', () => {
    expect(planOf(['--live', '--release']).webAppDelivery).toBe('release')
  })

  it('takes --release beside the three switches it does not touch', () => {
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

  it('refuses a run that leaves one or two of the three switches unnamed', () => {
    expect(() => planOf(['--agent=pi'])).toThrow(new MissingRunShape())
    expect(() => planOf(['--agent=pi', '--data=sandbox'])).toThrow(new MissingRunShape())
    expect(() => planOf(['--data=sandbox', '--issues=json'])).toThrow(new MissingRunShape())
  })

  it('refuses --live beside any of the three switches', () => {
    expect(() => planOf(['--live', '--agent=connected'])).toThrow(new MissingRunShape())
    expect(() => planOf(['--live', '--data=real'])).toThrow(new MissingRunShape())
    expect(() => planOf(['--live', '--issues=github'])).toThrow(new MissingRunShape())
    expect(() => planOf(['--live', ...SCRIPTED_SANDBOX_JSON_RUN])).toThrow(new MissingRunShape())
  })

  it('names the two shapes it accepts when it refuses a run', () => {
    expect(() => planOf([])).toThrow(
      'Name the run as either --live on its own, which sets --agent=connected, --data=real and --issues=github, or as all three of --agent=<connected|pi>, --data=<sandbox|real> and --issues=<json|github>.',
    )
  })

  it('keeps the sandbox of a run that reads the real PRDs but keeps its issues in JSON', () => {
    const sandboxDirectory = temporaryDirectory()
    const plan = planOf([...SCRIPTED_REAL_JSON_RUN, '--sandbox', sandboxDirectory])
    expect(plan.sandboxDirectory).toBe(sandboxDirectory)
    expect(plan.artifactsDirectory).toBe(LIVE_ARTIFACTS_DIRECTORY)
  })

  it('reads the artifacts directory a run names instead of the repository PRDs', () => {
    const artifactsDirectory = temporaryDirectory()
    expect(
      planOf([...SCRIPTED_REAL_JSON_RUN, '--artifacts-dir', artifactsDirectory]).artifactsDirectory,
    ).toBe(artifactsDirectory)
  })

  it('listens on the port it was given', () => {
    expect(planOf(['--live', '--port', '4952']).port).toBe(4952)
  })

  it('refuses a switch value outside the two it names', () => {
    expect(() => planOf(['--agent=wat', '--data=sandbox', '--issues=json'])).toThrow(
      new UnreadableAgentChoice('wat'),
    )
    expect(() => planOf(['--agent=pi', '--data=seeded', '--issues=json'])).toThrow(
      new UnreadableDataSource('seeded'),
    )
    expect(() => planOf(['--agent=pi', '--data=sandbox', '--issues=jira'])).toThrow(
      new UnreadableIssueStore('jira'),
    )
    expect(() => planOf(['--agent=', '--data=sandbox', '--issues=json'])).toThrow(
      new UnreadableAgentChoice(''),
    )
  })

  it('lists valid switch choices in refusal errors for --agent, --data, or --issues flags', () => {
    expect(() => planOf(['--agent=wat', '--data=sandbox', '--issues=json'])).toThrow(
      '--agent must be either connected or pi, and "wat" is neither.',
    )
    expect(() => planOf(['--agent=pi', '--data=seeded', '--issues=json'])).toThrow(
      '--data must be either sandbox or real, and "seeded" is neither.',
    )
    expect(() => planOf(['--agent=pi', '--data=sandbox', '--issues=jira'])).toThrow(
      '--issues must be either json or github, and "jira" is neither.',
    )
  })

  it('throws MissingPortValue when --port flag has no value', () => {
    expect(() => planOf(['--live', '--port'])).toThrow(new MissingPortValue())
  })

  it('throws UnreadablePort when --port value is non-numeric', () => {
    expect(() => planOf(['--live', '--port', 'forty'])).toThrow(new UnreadablePort('forty'))
  })

  it('refuses an artifacts directory flag left without a directory', () => {
    expect(() => planOf(['--live', '--artifacts-dir'])).toThrow(
      new MissingArtifactsDirectoryValue(),
    )
  })
})
