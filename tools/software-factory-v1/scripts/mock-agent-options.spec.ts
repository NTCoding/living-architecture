import { describe, expect, it } from 'vitest'
import { SANDBOX_ARTIFACTS_DIRECTORY, SANDBOX_ISSUES_PATH } from './seed-sandbox'
import { InvalidMockAgentOptionError, parseMockAgentOptions } from './mock-agent-options'

describe('parseMockAgentOptions', () => {
  it('reads the sandbox directories the mock agent seeded by default', () => {
    expect(parseMockAgentOptions([])).toStrictEqual({
      issueTracker: 'github',
      artifactsDirectory: SANDBOX_ARTIFACTS_DIRECTORY,
    })
  })

  it('writes the fixture issues file when the tracker is the fixture', () => {
    expect(parseMockAgentOptions(['--issue-tracker', 'fixture'])).toStrictEqual({
      issueTracker: 'fixture',
      artifactsDirectory: SANDBOX_ARTIFACTS_DIRECTORY,
      issuesFilePath: SANDBOX_ISSUES_PATH,
    })
  })

  it('uses explicit --artifacts-dir with --issues-file flags when provided', () => {
    expect(
      parseMockAgentOptions([
        '--artifacts-dir',
        '/factory-sandbox/PRDs',
        '--issue-tracker',
        'fixture',
        '--issues-file',
        '/factory-sandbox/issues.json',
      ]),
    ).toStrictEqual({
      issueTracker: 'fixture',
      artifactsDirectory: '/factory-sandbox/PRDs',
      issuesFilePath: '/factory-sandbox/issues.json',
    })
  })

  it('leaves the issues file out of a live GitHub run', () => {
    expect(
      parseMockAgentOptions([
        '--artifacts-dir',
        '/factory-sandbox/PRDs',
        '--issue-tracker',
        'github',
      ]),
    ).toStrictEqual({ issueTracker: 'github', artifactsDirectory: '/factory-sandbox/PRDs' })
  })

  it('rejects a tracker this agent cannot write to', () => {
    expect(() => parseMockAgentOptions(['--issue-tracker', 'jira'])).toThrow(
      new InvalidMockAgentOptionError('--issue-tracker must be one of github, fixture.'),
    )
  })

  it('rejects a flag left without its value', () => {
    expect(() => parseMockAgentOptions(['--artifacts-dir'])).toThrow(
      new InvalidMockAgentOptionError('--artifacts-dir needs a value.'),
    )
    expect(() => parseMockAgentOptions(['--issues-file', '--issue-tracker', 'fixture'])).toThrow(
      new InvalidMockAgentOptionError('--issues-file needs a value.'),
    )
  })
})
