import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  artifactsDirectoryOf,
  parseAgentConnectOptions,
  UnreadableAgentConnectOption,
} from './agent-connect'
import { EPIC_SLUG } from './agent-connect-fixtures'

describe('artifactsDirectoryOf', () => {
  it('reads the planning directory from --artifacts-dir', () => {
    expect(
      artifactsDirectoryOf({
        argv: ['--artifacts-dir', 'a/planning/directory'],
        environment: { FACTORY_ARTIFACTS_DIR: 'the/environment/directory' },
      }),
    ).toBe(path.resolve('a/planning/directory'))
  })

  it('reads the planning directory from FACTORY_ARTIFACTS_DIR', () => {
    expect(
      artifactsDirectoryOf({
        argv: [],
        environment: { FACTORY_ARTIFACTS_DIR: 'the/environment/directory' },
      }),
    ).toBe(path.resolve('the/environment/directory'))
  })

  it('returns the planning artefacts of this repository when no directory is given', () => {
    expect(artifactsDirectoryOf({ argv: [], environment: { FACTORY_ARTIFACTS_DIR: '  ' } })).toBe(
      path.join(process.cwd(), 'tools', 'software-factory-v1', 'artifacts', 'planning', 'PRDs'),
    )
  })
})

describe('parseAgentConnectOptions', () => {
  it('reads the planning directory from --artifacts-dir', () => {
    expect(
      parseAgentConnectOptions({
        argv: ['--artifacts-dir', 'a/planning/directory'],
        environment: {},
      }),
    ).toStrictEqual({ artifactsDirectory: path.resolve('a/planning/directory') })
  })

  it('throws UnreadableAgentConnectOption for the removed option --once', () => {
    expect(() => parseAgentConnectOptions({ argv: ['--once'], environment: {} })).toThrow(
      UnreadableAgentConnectOption,
    )
  })

  it('throws UnreadableAgentConnectOption for an argument that is not an option', () => {
    expect(() =>
      parseAgentConnectOptions({ argv: ['prompt', EPIC_SLUG], environment: {} }),
    ).toThrow(UnreadableAgentConnectOption)
  })

  it('throws UnreadableAgentConnectOption for --artifacts-dir with no value', () => {
    expect(() => parseAgentConnectOptions({ argv: ['--artifacts-dir'], environment: {} })).toThrow(
      UnreadableAgentConnectOption,
    )
  })
})
