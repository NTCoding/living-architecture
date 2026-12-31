import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { agentCommandOf, trackerArgumentsOf } from './agent-command'
import { agentOptionsOf } from './agent-options'
import { factoryFullPlanOf } from './factory-full-plan'
import { sandboxPathsIn } from './seed-sandbox'

const SANDBOX = path.resolve('a-sandbox')
const ISSUES_FILE = sandboxPathsIn(SANDBOX).issuesFilePath
const SANDBOX_RUN = ['--agent=connected', '--data=sandbox', '--issues=json', '--sandbox', SANDBOX]

describe('trackerArgumentsOf', () => {
  it('returns the issues file of the sandbox for a run with JSON issues', () => {
    expect(trackerArgumentsOf(factoryFullPlanOf({ argv: SANDBOX_RUN }))).toStrictEqual([
      '--issue-tracker',
      'fixture',
      '--issues-file',
      ISSUES_FILE,
    ])
  })

  it('returns GitHub for a live run', () => {
    expect(trackerArgumentsOf(factoryFullPlanOf({ argv: ['--live'] }))).toStrictEqual([
      '--issue-tracker',
      'github',
    ])
  })
})

describe('agentCommandOf', () => {
  it('returns the command without options for a live run', () => {
    expect(agentCommandOf(factoryFullPlanOf({ argv: ['--live'] }))).toBe(
      'pnpm --silent agent-connect',
    )
  })

  it('has the planning directory and the issues file of a sandbox run', () => {
    const plan = factoryFullPlanOf({ argv: SANDBOX_RUN })

    expect(agentCommandOf(plan)).toBe(
      `pnpm --silent agent-connect --artifacts-dir ${plan.artifactsDirectory} --issue-tracker fixture --issues-file ${ISSUES_FILE}`,
    )
  })

  it('has options that the agent accepts', () => {
    const plan = factoryFullPlanOf({ argv: SANDBOX_RUN })

    expect(
      agentOptionsOf({
        argv: agentCommandOf(plan).split(' ').slice(3),
        environment: {},
        defaultArtifactsDirectory: '/elsewhere',
      }),
    ).toStrictEqual({ artifactsDirectory: plan.artifactsDirectory, issuesFilePath: ISSUES_FILE })
  })
})
