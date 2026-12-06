import { describe, expect, it } from 'vitest'
import { SANDBOX_ARTIFACTS_DIRECTORY } from './seed-sandbox'
import { MissingArtifactsDirectoryValue, factoryFullPlanOf } from './factory-full-plan'
import { bffCommandOf } from './serve-factory'

const NAMED_ARTIFACTS_DIRECTORY = 'docs/project/PRD'
const SCRIPTED_SANDBOX_JSON_RUN: readonly string[] = [
  '--agent=pi',
  '--data=sandbox',
  '--issues=json',
]

describe('factoryFullPlanOf artifacts directory', () => {
  it('reads the PRDs directory a live run names instead of the one it defaults to', () => {
    const plan = factoryFullPlanOf({
      argv: ['--live', '--artifacts-dir', NAMED_ARTIFACTS_DIRECTORY],
    })

    expect(plan.artifactsDirectory).toBe(NAMED_ARTIFACTS_DIRECTORY)
  })

  it('keeps serving the sandbox it seeded even when a run names an artifacts directory', () => {
    const plan = factoryFullPlanOf({
      argv: [...SCRIPTED_SANDBOX_JSON_RUN, '--artifacts-dir', NAMED_ARTIFACTS_DIRECTORY],
    })

    expect(plan.artifactsDirectory).toBe(SANDBOX_ARTIFACTS_DIRECTORY)
  })

  it('plans the data of a sandbox run from the sandbox, whatever directory it names', () => {
    const plan = factoryFullPlanOf({
      argv: [...SCRIPTED_SANDBOX_JSON_RUN, '--artifacts-dir', NAMED_ARTIFACTS_DIRECTORY],
    })

    expect(plan.data).toBe('sandbox')
  })

  it('plans the data of a live run from the artifacts directory it names', () => {
    const plan = factoryFullPlanOf({
      argv: ['--live', '--artifacts-dir', NAMED_ARTIFACTS_DIRECTORY],
    })

    expect(plan.data).toBe('real')
  })

  it('refuses a live run whose artifacts directory flag has no value', () => {
    expect(() =>
      factoryFullPlanOf({
        argv: ['--live', '--artifacts-dir'],
      }),
    ).toThrow(new MissingArtifactsDirectoryValue())
  })

  it('passes the named artifacts directory straight to the BFF it starts', () => {
    const plan = factoryFullPlanOf({
      argv: ['--live', '--artifacts-dir', NAMED_ARTIFACTS_DIRECTORY],
    })

    expect(bffCommandOf(plan).args).toContain(NAMED_ARTIFACTS_DIRECTORY)
  })
})
