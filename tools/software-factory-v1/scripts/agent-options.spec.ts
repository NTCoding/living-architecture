import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { makeTempDir } from './__fixtures__/task-creation-epic'
import { agentOptionsOf, UnreadableAgentOption } from './agent-options'

const DEFAULT_DIRECTORY = '/repository/planning/PRDs'

function optionsOf(
  argv: readonly string[],
  environment: Readonly<Record<string, string | undefined>> = {},
) {
  return agentOptionsOf({ argv, environment, defaultArtifactsDirectory: DEFAULT_DIRECTORY })
}

describe('agentOptionsOf', () => {
  it('reads the planning directory from --artifacts-dir before FACTORY_ARTIFACTS_DIR', () => {
    const options = optionsOf(['--artifacts-dir', 'a/planning/directory'], {
      FACTORY_ARTIFACTS_DIR: 'the/environment/directory',
    })

    expect(options.artifactsDirectory).toBe(path.resolve('a/planning/directory'))
  })

  it('reads the planning directory from FACTORY_ARTIFACTS_DIR', () => {
    expect(
      optionsOf([], { FACTORY_ARTIFACTS_DIR: 'the/environment/directory' }).artifactsDirectory,
    ).toBe(path.resolve('the/environment/directory'))
  })

  it('returns the default planning directory when none is given', () => {
    expect(optionsOf([], { FACTORY_ARTIFACTS_DIR: '  ' }).artifactsDirectory).toBe(
      DEFAULT_DIRECTORY,
    )
  })

  it('opens issues on GitHub for a planning directory outside a sandbox', () => {
    expect(optionsOf([]).issuesFilePath).toBeUndefined()
  })

  it('opens issues in the sandbox that the planning directory is in', () => {
    const sandbox = makeTempDir('sf-agent-options-')
    const issuesFilePath = path.join(sandbox, '.factory', 'issues.json')
    mkdirSync(path.dirname(issuesFilePath))
    writeFileSync(issuesFilePath, '{}')

    expect(
      optionsOf(['--artifacts-dir', path.join(sandbox, 'artifacts', 'planning', 'PRDs')])
        .issuesFilePath,
    ).toBe(issuesFilePath)
  })

  it('opens issues in the file from --issues-file', () => {
    expect(
      optionsOf(['--issue-tracker', 'fixture', '--issues-file', 'a/issues.json']).issuesFilePath,
    ).toBe(path.resolve('a/issues.json'))
  })

  it('opens issues on GitHub for --issue-tracker github', () => {
    expect(optionsOf(['--issue-tracker', 'github']).issuesFilePath).toBeUndefined()
  })

  it.each([
    { why: 'an unknown option', argv: ['--once'] },
    { why: 'an argument that is not an option', argv: ['prompt'] },
    { why: '--artifacts-dir without a value', argv: ['--artifacts-dir'] },
    { why: '--issues-file without a value', argv: ['--issues-file', '--issue-tracker', 'fixture'] },
    { why: 'an unknown tracker', argv: ['--issue-tracker', 'jira'] },
    { why: 'the fixture tracker without a file', argv: ['--issue-tracker', 'fixture'] },
    {
      why: 'the GitHub tracker with a file',
      argv: ['--issue-tracker', 'github', '--issues-file', 'a/issues.json'],
    },
  ])('throws UnreadableAgentOption for $why', ({ argv }) => {
    expect(() => optionsOf(argv)).toThrow(UnreadableAgentOption)
  })
})
