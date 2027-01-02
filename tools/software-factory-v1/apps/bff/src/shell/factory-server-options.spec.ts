import { agentPresenceFilePathOf } from '@software-factory/planning-use-cases/node'
import path from 'node:path'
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
  it.each([
    { option: 'port', value: 4848 },
    { option: 'issueTracker', value: 'github' },
    { option: 'readOnly', value: false },
    { option: 'artifactsDirectory', value: 'tools/software-factory-v1/artifacts/planning/PRDs' },
    { option: 'telemetryDatabasePath', value: '.factory/mastra.db' },
    { option: 'agentMode', value: 'connected' },
    {
      option: 'agentPresenceFilePath',
      value: path.resolve(
        '.factory/agent-presence/tools-software-factory-v1-artifacts-planning-PRDs.json',
      ),
    },
    { option: 'factoryScriptPath', value: 'tools/dev-workflow-v3/src/shell/main.ts' },
    { option: 'runLocksDirectory', value: '.factory/locks' },
  ])('sets $option to $value when no flag is given', ({ option, value }) => {
    expect(optionsOf([])[option]).toBe(value)
  })

  it('serves the web app from web/dist when no flag is given', () => {
    expect(optionsOf([])['webDistDirectory']).toMatch(/web\/dist$/)
  })

  it('returns the value of each of the seven flags it is given', () => {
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
      agentPresenceFilePath: agentPresenceFilePathOf({
        workingDirectory: process.cwd(),
        artifactsDirectory: '/artifacts',
      }),
      readOnly: true,
    })
  })

  it('reads the issues from the file that --issues-file names', () => {
    const options = optionsOf([
      '--issue-tracker',
      'fixture',
      '--issues-file',
      '/sandbox/issues.json',
    ])

    expect(options['issuesFilePath']).toBe('/sandbox/issues.json')
  })

  it('has no script that builds tickets when the tickets are fixtures', () => {
    expect(optionsOf(['--issue-tracker', 'fixture'])).not.toHaveProperty('factoryScriptPath')
  })

  it('knows no locks of another script that builds tickets', () => {
    expect(optionsOf(['--factory-script', 'stand-in.ts'])).not.toHaveProperty('runLocksDirectory')
  })

  it('builds tickets with the script that --factory-script names', () => {
    const options = optionsOf([
      '--issue-tracker',
      'fixture',
      '--factory-script',
      'scripts/stand-in-factory.ts',
    ])

    expect(options['factoryScriptPath']).toBe('scripts/stand-in-factory.ts')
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

  it('rejects an unknown agent mode', () => {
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
