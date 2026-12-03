import { describe, expect, it } from 'vitest'
import { SANDBOX_ARTIFACTS_DIRECTORY } from './seed-sandbox'
import { MissingArtifactsDirectoryValue, bffCommandOf, factoryFullPlanOf } from './serve-factory'

const NAMED_ARTIFACTS_DIRECTORY = 'docs/project/PRD'

function assistantEnvironment(): Readonly<Record<string, string>> {
  return { PATH: '', FACTORY_STAGE_QUESTION_CLI: process.execPath }
}

describe('factoryFullPlanOf artifacts directory', () => {
  it('reads the PRDs directory a live run names instead of the one it defaults to', () => {
    const plan = factoryFullPlanOf({
      argv: ['--live', '--artifacts-dir', NAMED_ARTIFACTS_DIRECTORY],
      environment: assistantEnvironment(),
    })

    expect(plan.artifactsDirectory).toBe(NAMED_ARTIFACTS_DIRECTORY)
  })

  it('keeps rehearsing on the sandbox it seeded even when a run names an artifacts directory', () => {
    const plan = factoryFullPlanOf({
      argv: ['--artifacts-dir', NAMED_ARTIFACTS_DIRECTORY],
      environment: assistantEnvironment(),
    })

    expect(plan.artifactsDirectory).toBe(SANDBOX_ARTIFACTS_DIRECTORY)
  })

  it('refuses a live run whose artifacts directory flag has no value', () => {
    expect(() =>
      factoryFullPlanOf({
        argv: ['--live', '--artifacts-dir'],
        environment: assistantEnvironment(),
      }),
    ).toThrow(new MissingArtifactsDirectoryValue())
  })

  it('passes the named artifacts directory straight to the BFF it starts', () => {
    const plan = factoryFullPlanOf({
      argv: ['--live', '--artifacts-dir', NAMED_ARTIFACTS_DIRECTORY],
      environment: assistantEnvironment(),
    })

    expect(bffCommandOf(plan).args).toContain(NAMED_ARTIFACTS_DIRECTORY)
  })
})
