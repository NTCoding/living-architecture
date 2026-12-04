import { describe, expect, it } from 'vitest'
import { parseFactoryServerOptions } from './factory-server-options'

function optionsOf(argv: readonly string[]): Record<string, unknown> {
  const parsed = parseFactoryServerOptions(argv)
  if (!parsed.ok) {
    throw new FactoryOptionsFixtureError(parsed.message)
  }
  return { ...parsed.options }
}

class FactoryOptionsFixtureError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FactoryOptionsFixtureError'
  }
}

describe('parseFactoryServerOptions', () => {
  it('uses the documented defaults', () => {
    const options = optionsOf([])

    expect(options['port']).toBe(4848)
    expect(options['issueTracker']).toBe('github')
    expect(options['readOnly']).toBe(false)
    expect(options['artifactsDirectory']).toBe('tools/software-factory-v1/artifacts/planning/PRDs')
  })

  it('points the telemetry reader at the factory database', () => {
    const options = optionsOf([])

    expect(options['telemetryDatabasePath']).toBe('.factory/mastra.db')
    expect(options['webDistDirectory']).toMatch(/web\/dist$/)
  })

  it('starts no agent of its own unless the run says it does', () => {
    const options = optionsOf([])

    expect(options['agentMode']).toBe('connected')
  })

  it('reads the record of a connected agent from beside the telemetry database', () => {
    const options = optionsOf([])

    expect(options['agentPresenceFilePath']).toBe('.factory/agent-presence.json')
  })

  it('reads every option', () => {
    const options = optionsOf([
      '--artifacts-dir',
      '/artifacts',
      '--mastra-db',
      '/telemetry.db',
      '--web-dist',
      '/web',
      '--port',
      '5050',
      '--issue-tracker',
      'fixture',
      '--agent',
      'pi',
      '--read-only',
    ])

    expect(options).toStrictEqual({
      artifactsDirectory: '/artifacts',
      telemetryDatabasePath: '/telemetry.db',
      webDistDirectory: '/web',
      port: 5050,
      issueTracker: 'fixture',
      agentMode: 'pi',
      agentPresenceFilePath: '.factory/agent-presence.json',
      readOnly: true,
    })
  })

  it('reads --issues-file when provided', () => {
    const options = optionsOf([
      '--issue-tracker',
      'fixture',
      '--issues-file',
      '/sandbox/issues.json',
    ])

    expect(options['issuesFilePath']).toBe('/sandbox/issues.json')
  })

  it('rejects a flag without a value', () => {
    expect(parseFactoryServerOptions(['--port'])).toStrictEqual({
      ok: false,
      message: '--port needs a value.',
    })
  })

  it('rejects a port that is not a positive whole number', () => {
    expect(parseFactoryServerOptions(['--port', 'nonsense'])).toStrictEqual({
      ok: false,
      message: '--port needs a positive whole number.',
    })
  })

  it('rejects a negative port', () => {
    expect(parseFactoryServerOptions(['--port', '-1'])).toStrictEqual({
      ok: false,
      message: '--port needs a positive whole number.',
    })
  })

  it('rejects an unknown issue tracker', () => {
    expect(parseFactoryServerOptions(['--issue-tracker', 'jira'])).toStrictEqual({
      ok: false,
      message: '--issue-tracker must be one of github, fixture.',
    })
  })

  it('rejects an agent mode the factory cannot report', () => {
    expect(parseFactoryServerOptions(['--agent', 'somebody'])).toStrictEqual({
      ok: false,
      message: '--agent must be one of connected, pi.',
    })
  })

  it('rejects an unknown flag', () => {
    expect(parseFactoryServerOptions(['--turbo'])).toStrictEqual({
      ok: false,
      message: "Unknown factory option '--turbo'.",
    })
  })
})
