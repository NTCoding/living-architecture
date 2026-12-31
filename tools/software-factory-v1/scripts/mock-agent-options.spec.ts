import { describe, expect, it } from 'vitest'
import { SANDBOX_ARTIFACTS_DIRECTORY, SANDBOX_ISSUES_PATH } from './seed-sandbox'
import { InvalidMockAgentOptionError, parseMockAgentOptions } from './mock-agent-options'

describe('parseMockAgentOptions', () => {
  it('returns the github tracker with the sandbox PRDs directory without flags', () => {
    expect(parseMockAgentOptions([])).toStrictEqual({
      issueTracker: 'github',
      artifactsDirectory: SANDBOX_ARTIFACTS_DIRECTORY,
    })
  })

  it('returns the sandbox issues file for the fixture tracker', () => {
    expect(parseMockAgentOptions(['--issue-tracker', 'fixture'])).toStrictEqual({
      issueTracker: 'fixture',
      artifactsDirectory: SANDBOX_ARTIFACTS_DIRECTORY,
      issuesFilePath: SANDBOX_ISSUES_PATH,
    })
  })

  it('returns the paths in --artifacts-dir and --issues-file', () => {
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

  it('returns no issues file for the github tracker', () => {
    expect(
      parseMockAgentOptions([
        '--artifacts-dir',
        '/factory-sandbox/PRDs',
        '--issue-tracker',
        'github',
      ]),
    ).toStrictEqual({ issueTracker: 'github', artifactsDirectory: '/factory-sandbox/PRDs' })
  })

  it('throws InvalidMockAgentOptionError for the tracker jira', () => {
    expect(() => parseMockAgentOptions(['--issue-tracker', 'jira'])).toThrow(
      new InvalidMockAgentOptionError('--issue-tracker must be one of github, fixture.'),
    )
  })

  it.each([
    { flag: '--artifacts-dir', argv: ['--artifacts-dir'] },
    { flag: '--issues-file', argv: ['--issues-file', '--issue-tracker', 'fixture'] },
  ])('throws InvalidMockAgentOptionError when $flag has no value', ({ flag, argv }) => {
    expect(() => parseMockAgentOptions(argv)).toThrow(
      new InvalidMockAgentOptionError(`${flag} needs a value.`),
    )
  })
})
