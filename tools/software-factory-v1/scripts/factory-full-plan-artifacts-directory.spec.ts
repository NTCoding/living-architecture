import { describe, expect, it } from 'vitest'
import { MissingArtifactsDirectoryValue, factoryFullPlanOf } from './factory-full-plan'
import { SANDBOX_ARTIFACTS_DIRECTORY } from './seed-sandbox'

const NAMED_ARTIFACTS_DIRECTORY = 'docs/project/PRD'

function planWithArtifactsDirectory(run: readonly string[]) {
  return factoryFullPlanOf({ argv: [...run, '--artifacts-dir', NAMED_ARTIFACTS_DIRECTORY] })
}

describe('factoryFullPlanOf with --artifacts-dir', () => {
  it.each([
    { run: 'live run', argv: ['--live'] },
    { run: 'run with JSON issues', argv: ['--agent=pi', '--data=real', '--issues=json'] },
  ])('plans the named directory for a $run on the real PRDs', ({ argv }) => {
    expect(planWithArtifactsDirectory(argv).artifactsDirectory).toBe(NAMED_ARTIFACTS_DIRECTORY)
  })

  it('plans the real data for a live run', () => {
    expect(planWithArtifactsDirectory(['--live']).data).toBe('real')
  })

  it('plans the PRDs directory of the sandbox for a sandbox run', () => {
    const plan = planWithArtifactsDirectory(['--agent=pi', '--data=sandbox', '--issues=json'])

    expect(plan.artifactsDirectory).toBe(SANDBOX_ARTIFACTS_DIRECTORY)
  })

  it('plans the sandbox data for a sandbox run', () => {
    const plan = planWithArtifactsDirectory(['--agent=pi', '--data=sandbox', '--issues=json'])

    expect(plan.data).toBe('sandbox')
  })

  it('throws MissingArtifactsDirectoryValue when --artifacts-dir has no value', () => {
    expect(() => factoryFullPlanOf({ argv: ['--live', '--artifacts-dir'] })).toThrow(
      new MissingArtifactsDirectoryValue(),
    )
  })
})
