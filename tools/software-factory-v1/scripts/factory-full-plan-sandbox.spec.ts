import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { factoryFullPlanOf } from './factory-full-plan'
import { MissingSandboxDirectoryValue } from './seed-sandbox'

const LIVE_ARTIFACTS_DIRECTORY = path.resolve(
  process.cwd(),
  'tools/software-factory-v1/artifacts/planning/PRDs',
)
const NAMED_SANDBOX_DIRECTORY = path.join(tmpdir(), 'sf-sandbox-option')
const SCRIPTED_SANDBOX_JSON_RUN: readonly string[] = [
  '--agent=pi',
  '--data=sandbox',
  '--issues=json',
]
const NAMED_SANDBOX_RUN: readonly string[] = [
  ...SCRIPTED_SANDBOX_JSON_RUN,
  '--sandbox',
  NAMED_SANDBOX_DIRECTORY,
]

function planOf(argv: readonly string[]) {
  return factoryFullPlanOf({ argv })
}

describe('factoryFullPlanOf with --sandbox', () => {
  it('plans the PRDs directory inside the named sandbox', () => {
    expect(planOf(NAMED_SANDBOX_RUN)).toStrictEqual({
      port: 4848,
      webPort: 5179,
      sandboxDirectory: NAMED_SANDBOX_DIRECTORY,
      artifactsDirectory: path.join(NAMED_SANDBOX_DIRECTORY, 'artifacts/planning/PRDs'),
      agent: 'pi',
      data: 'sandbox',
      issues: 'json',
      webAppDelivery: 'source',
    })
  })

  it('throws MissingSandboxDirectoryValue when --sandbox has no value', () => {
    expect(() => planOf([...SCRIPTED_SANDBOX_JSON_RUN, '--sandbox'])).toThrow(
      new MissingSandboxDirectoryValue(),
    )
  })

  it('plans the real PRDs for a --live run that names a sandbox', () => {
    expect(planOf(['--live', '--sandbox', NAMED_SANDBOX_DIRECTORY]).data).toBe('real')
  })

  it('plans the named sandbox beside the real PRDs of a run with JSON issues', () => {
    const plan = planOf([
      '--agent=pi',
      '--data=real',
      '--issues=json',
      '--sandbox',
      NAMED_SANDBOX_DIRECTORY,
    ])

    expect(plan.sandboxDirectory).toBe(NAMED_SANDBOX_DIRECTORY)
    expect(plan.artifactsDirectory).toBe(LIVE_ARTIFACTS_DIRECTORY)
  })
})
