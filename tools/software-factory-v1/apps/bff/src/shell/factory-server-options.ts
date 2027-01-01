import { agentPresenceFilePathOf } from '@software-factory/planning-use-cases/node'
import path from 'node:path'

const DEFAULT_PORT = 4848
const DEFAULT_ARTIFACTS_DIRECTORY = 'tools/software-factory-v1/artifacts/planning/PRDs'
const DEFAULT_TELEMETRY_DATABASE = '.factory/mastra.db'
const DEFAULT_FACTORY_SCRIPT = 'tools/dev-workflow-v3/src/shell/main.ts'
const ISSUE_TRACKER_SOURCES = ['github', 'fixture'] as const
const AGENT_MODES = ['connected', 'pi'] as const

const VALUE_FLAGS = [
  '--artifacts-dir',
  '--mastra-db',
  '--web-dist',
  '--port',
  '--issue-tracker',
  '--issues-file',
  '--agent',
  '--factory-script',
] as const

type FactoryIssueTrackerSource = (typeof ISSUE_TRACKER_SOURCES)[number]

type FactoryAgentMode = (typeof AGENT_MODES)[number]

interface FactoryServerOptions {
  readonly artifactsDirectory: string
  readonly telemetryDatabasePath: string
  readonly webDistDirectory: string
  readonly port: number
  readonly issueTracker: FactoryIssueTrackerSource
  readonly agentMode: FactoryAgentMode
  readonly agentPresenceFilePath: string
  readonly issuesFilePath?: string | undefined
  /** The script that builds tickets. A factory with fixture tickets has none unless it is given. */
  readonly factoryScriptPath?: string | undefined
  /** Where "pnpm factory" locks a number while it works on it. Another script locks nothing. */
  readonly runLocksDirectory?: string | undefined
  readonly readOnly: boolean
}

interface MutableOptions {
  artifactsDirectory: string
  telemetryDatabasePath: string
  webDistDirectory: string
  port: number
  issueTracker: FactoryIssueTrackerSource
  agentMode: FactoryAgentMode
  issuesFilePath?: string | undefined
  factoryScriptPath?: string | undefined
  readOnly: boolean
}

type ParsedOption =
  | { readonly ok: true; readonly values: MutableOptions; readonly nextIndex: number }
  | { readonly ok: false; readonly message: string }

type ParsedOptions =
  | { readonly ok: true; readonly options: FactoryServerOptions }
  | { readonly ok: false; readonly message: string }

function defaultWebDistDirectory(): string {
  return path.resolve(import.meta.dirname, '../../../web/dist')
}

function readValue(argv: readonly string[], index: number, flag: string): ParsedValue {
  const value = argv[index + 1]
  if (value === undefined) {
    return { ok: false, message: `${flag} needs a value.` }
  }
  return { ok: true, value }
}

type ParsedValue =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly message: string }

function readIssueTracker(value: string): FactoryIssueTrackerSource | null {
  const matched = ISSUE_TRACKER_SOURCES.find((source) => source === value)
  if (matched === undefined) {
    return null
  }
  return matched
}

function readAgentMode(value: string): FactoryAgentMode | null {
  const matched = AGENT_MODES.find((mode) => mode === value)
  if (matched === undefined) {
    return null
  }
  return matched
}

function readPort(value: string): number | null {
  const port = Number.parseInt(value, 10)
  if (Number.isNaN(port) || port <= 0) {
    return null
  }
  return port
}

/** @riviere-role main */
export function parseFactoryServerOptions(argv: readonly string[]): ParsedOptions {
  const initial: MutableOptions = {
    artifactsDirectory: DEFAULT_ARTIFACTS_DIRECTORY,
    telemetryDatabasePath: DEFAULT_TELEMETRY_DATABASE,
    webDistDirectory: defaultWebDistDirectory(),
    port: DEFAULT_PORT,
    issueTracker: 'github',
    agentMode: 'connected',
    readOnly: false,
  }
  const parsed = applyAllOptions(initial, argv, 0)
  if (!parsed.ok) {
    return parsed
  }
  const { values } = parsed
  const usesDefaultFactoryScript =
    values.issueTracker === 'github' && values.factoryScriptPath === undefined
  return {
    ok: true,
    options: {
      ...values,
      agentPresenceFilePath: agentPresenceFilePathOf({
        workingDirectory: process.cwd(),
        artifactsDirectory: values.artifactsDirectory,
      }),
      ...(usesDefaultFactoryScript
        ? {
            factoryScriptPath: DEFAULT_FACTORY_SCRIPT,
            runLocksDirectory: path.join(path.dirname(values.telemetryDatabasePath), 'locks'),
          }
        : {}),
    },
  }
}

function applyAllOptions(
  values: MutableOptions,
  argv: readonly string[],
  index: number,
): ParsedOption {
  if (index >= argv.length) {
    return { ok: true, values, nextIndex: index }
  }
  const applied = applyOption(values, argv, index)
  if (!applied.ok) {
    return applied
  }
  return applyAllOptions(values, argv, applied.nextIndex)
}

function applyOption(values: MutableOptions, argv: readonly string[], index: number): ParsedOption {
  const flag = argv[index]
  if (flag === '--read-only') {
    values.readOnly = true
    return { ok: true, values, nextIndex: index + 1 }
  }
  if (flag === undefined) {
    return { ok: false, message: 'The factory options ended without a flag.' }
  }
  if (!VALUE_FLAGS.some((known) => known === flag)) {
    return { ok: false, message: `Unknown factory option '${flag}'.` }
  }
  const optionValue = readValue(argv, index, flag)
  if (!optionValue.ok) {
    return optionValue
  }
  return applyValueOption(values, flag, optionValue.value, index)
}

function applyValueOption(
  values: MutableOptions,
  flag: string,
  value: string,
  index: number,
): ParsedOption {
  const nextIndex = index + 2
  if (flag === '--artifacts-dir') {
    values.artifactsDirectory = value
    return { ok: true, values, nextIndex }
  }
  if (flag === '--mastra-db') {
    values.telemetryDatabasePath = value
    return { ok: true, values, nextIndex }
  }
  if (flag === '--web-dist') {
    values.webDistDirectory = value
    return { ok: true, values, nextIndex }
  }
  if (flag === '--port') {
    return applyPort(values, value, nextIndex)
  }
  if (flag === '--issue-tracker') {
    return applyIssueTracker(values, value, nextIndex)
  }
  if (flag === '--agent') {
    return applyAgentMode(values, value, nextIndex)
  }
  if (flag === '--factory-script') {
    values.factoryScriptPath = value
    return { ok: true, values, nextIndex }
  }
  if (flag === '--issues-file') {
    values.issuesFilePath = value
    return { ok: true, values, nextIndex }
  }
  return { ok: false, message: `Unknown factory option '${flag}'.` }
}

function applyPort(values: MutableOptions, value: string, nextIndex: number): ParsedOption {
  const port = readPort(value)
  if (port === null) {
    return { ok: false, message: '--port needs a positive whole number.' }
  }
  values.port = port
  return { ok: true, values, nextIndex }
}

function applyIssueTracker(values: MutableOptions, value: string, nextIndex: number): ParsedOption {
  const issueTracker = readIssueTracker(value)
  if (issueTracker === null) {
    return {
      ok: false,
      message: `--issue-tracker must be one of ${ISSUE_TRACKER_SOURCES.join(', ')}.`,
    }
  }
  values.issueTracker = issueTracker
  return { ok: true, values, nextIndex }
}

function applyAgentMode(values: MutableOptions, value: string, nextIndex: number): ParsedOption {
  const agentMode = readAgentMode(value)
  if (agentMode === null) {
    return { ok: false, message: `--agent must be one of ${AGENT_MODES.join(', ')}.` }
  }
  values.agentMode = agentMode
  return { ok: true, values, nextIndex }
}
