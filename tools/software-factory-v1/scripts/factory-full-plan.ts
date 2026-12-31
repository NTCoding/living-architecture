import path from 'node:path'
import { sandboxDirectoryOf, sandboxPathsIn } from './seed-sandbox'

const FACTORY_ROOT = path.resolve(process.cwd(), 'tools/software-factory-v1')

/** @riviere-role main */
export const LIVE_ARTIFACTS_DIRECTORY = path.join(FACTORY_ROOT, 'artifacts', 'planning', 'PRDs')
const DEFAULT_PORT = 4848
const DEFAULT_WEB_PORT = 5179
const LIVE_FLAG = '--live'
const RELEASE_FLAG = '--release'
const PORT_FLAG = '--port'
const WEB_PORT_FLAG = '--web-port'
const ARTIFACTS_DIRECTORY_FLAG = '--artifacts-dir'
const AGENT_FLAG = '--agent'
const DATA_FLAG = '--data'
const ISSUES_FLAG = '--issues'
const AGENT_CHOICES = ['connected', 'pi'] as const
const DATA_CHOICES = ['sandbox', 'real'] as const
const ISSUE_CHOICES = ['json', 'github'] as const

/** @riviere-role main */
export type FactoryAgentChoice = (typeof AGENT_CHOICES)[number]

/** @riviere-role main */
export type FactoryDataSource = (typeof DATA_CHOICES)[number]

/** @riviere-role main */
export type FactoryIssueStore = (typeof ISSUE_CHOICES)[number]

/** @riviere-role main */
export type FactoryWebAppDelivery = 'source' | 'release'

/** @riviere-role main */
export interface FactoryRunChoices {
  readonly agent: FactoryAgentChoice
  readonly data: FactoryDataSource
  readonly issues: FactoryIssueStore
}

const LIVE_RUN_CHOICES: FactoryRunChoices = {
  agent: 'connected',
  data: 'real',
  issues: 'github',
}

interface NamedSwitches {
  readonly agent: FactoryAgentChoice | undefined
  readonly data: FactoryDataSource | undefined
  readonly issues: FactoryIssueStore | undefined
}

/**
 * What a run decided before it starts anything, one field per switch: whether the run starts an
 * agent of its own for testing or leaves the stages to the agent the person connects, where the
 * planning documents and the telemetry come from, and where the tickets are opened. A run names all
 * three switches, so it can be real in one and sandboxed, kept in JSON or answered by pi in the
 * others; only `--live` names the real one of each for it. The delivery is the fourth decision and
 * stands on its own: the page comes from the sources Vite compiles, or from the bundle the BFF was
 * built with.
 * @riviere-role main
 */
export interface FactoryFullPlan {
  readonly port: number
  readonly webPort: number
  readonly sandboxDirectory: string
  readonly artifactsDirectory: string
  readonly agent: FactoryAgentChoice
  readonly data: FactoryDataSource
  readonly issues: FactoryIssueStore
  readonly webAppDelivery: FactoryWebAppDelivery
}

/** @riviere-role main */
export interface FactoryFullPlanInput {
  readonly argv: readonly string[]
}

/** @riviere-role cli-error */
export class MissingArtifactsDirectoryValue extends Error {
  constructor() {
    super(`${ARTIFACTS_DIRECTORY_FLAG} needs the directory the run should read.`)
    this.name = 'MissingArtifactsDirectoryValue'
  }
}

/** @riviere-role cli-error */
export class MissingPortValue extends Error {
  constructor() {
    super(`${PORT_FLAG} needs a port number to listen on.`)
    this.name = 'MissingPortValue'
  }
}

/** @riviere-role cli-error */
export class MissingWebPortValue extends Error {
  constructor() {
    super(`${WEB_PORT_FLAG} needs a port number for the page to listen on.`)
    this.name = 'MissingWebPortValue'
  }
}

/** @riviere-role cli-error */
export class UnreadableWebPort extends Error {
  constructor(reported: string) {
    super(`${WEB_PORT_FLAG} needs a positive whole number, and "${reported}" is not one.`)
    this.name = 'UnreadableWebPort'
  }
}

/** @riviere-role cli-error */
export class UnreadablePort extends Error {
  constructor(reported: string) {
    super(`${PORT_FLAG} needs a positive whole number, and "${reported}" is not one.`)
    this.name = 'UnreadablePort'
  }
}

/** @riviere-role cli-error */
export class UnreadableAgentChoice extends Error {
  constructor(reported: string) {
    super(
      `${AGENT_FLAG} must be either ${AGENT_CHOICES.join(' or ')}, and "${reported}" is neither.`,
    )
    this.name = 'UnreadableAgentChoice'
  }
}

/** @riviere-role cli-error */
export class UnreadableDataSource extends Error {
  constructor(reported: string) {
    super(`${DATA_FLAG} must be either ${DATA_CHOICES.join(' or ')}, and "${reported}" is neither.`)
    this.name = 'UnreadableDataSource'
  }
}

/** @riviere-role cli-error */
export class UnreadableIssueStore extends Error {
  constructor(reported: string) {
    super(
      `${ISSUES_FLAG} must be either ${ISSUE_CHOICES.join(' or ')}, and "${reported}" is neither.`,
    )
    this.name = 'UnreadableIssueStore'
  }
}

/** @riviere-role cli-error */
export class MissingRunShape extends Error {
  constructor() {
    super(
      `Name the run as either ${LIVE_FLAG} on its own, which sets ${AGENT_FLAG}=${LIVE_RUN_CHOICES.agent}, ${DATA_FLAG}=${LIVE_RUN_CHOICES.data} and ${ISSUES_FLAG}=${LIVE_RUN_CHOICES.issues}, or as all three of ${AGENT_FLAG}=<${AGENT_CHOICES.join('|')}>, ${DATA_FLAG}=<${DATA_CHOICES.join('|')}> and ${ISSUES_FLAG}=<${ISSUE_CHOICES.join('|')}>.`,
    )
    this.name = 'MissingRunShape'
  }
}

/**
 * The plan the run follows before it starts anything: the port the app listens on, the sandbox a
 * run keeps its JSON issues and telemetry in, the three switches that decide who answers the stages
 * and where the planning and the tickets come from, and how the page reaches the browser. A run that
 * leaves the shape open is refused rather than planned as a rehearsal.
 * @riviere-role main
 */
export function factoryFullPlanOf(input: FactoryFullPlanInput): FactoryFullPlan {
  const choices = choicesOf(input.argv)
  const sandboxDirectory = sandboxDirectoryOf(input.argv)
  return {
    port: portOf(input.argv),
    webPort: webPortOf(input.argv),
    sandboxDirectory,
    artifactsDirectory: artifactsDirectoryOf(choices.data, input.argv, sandboxDirectory),
    agent: choices.agent,
    data: choices.data,
    issues: choices.issues,
    webAppDelivery: webAppDeliveryOf(input.argv),
  }
}

/**
 * A run serves the sources unless it says `--release`, which is the only reason it would compile the
 * app and hand the bundle to the BFF instead.
 */
function webAppDeliveryOf(argv: readonly string[]): FactoryWebAppDelivery {
  return argv.includes(RELEASE_FLAG) ? 'release' : 'source'
}

function choicesOf(argv: readonly string[]): FactoryRunChoices {
  const named = namedSwitchesOf(argv)
  if (argv.includes(LIVE_FLAG)) {
    return liveChoicesOf(named)
  }
  return allNamedChoicesOf(named)
}

function namedSwitchesOf(argv: readonly string[]): NamedSwitches {
  return {
    agent: agentChoiceOf(argv),
    data: dataSourceOf(argv),
    issues: issueStoreOf(argv),
  }
}

function liveChoicesOf(named: NamedSwitches): FactoryRunChoices {
  if (named.agent !== undefined || named.data !== undefined || named.issues !== undefined) {
    throw new MissingRunShape()
  }
  return LIVE_RUN_CHOICES
}

function allNamedChoicesOf(named: NamedSwitches): FactoryRunChoices {
  if (named.agent === undefined || named.data === undefined || named.issues === undefined) {
    throw new MissingRunShape()
  }
  return { agent: named.agent, data: named.data, issues: named.issues }
}

function agentChoiceOf(argv: readonly string[]): FactoryAgentChoice | undefined {
  return choiceIn(
    reportedValueOf(argv, AGENT_FLAG),
    AGENT_CHOICES,
    (reported) => new UnreadableAgentChoice(reported),
  )
}

function dataSourceOf(argv: readonly string[]): FactoryDataSource | undefined {
  return choiceIn(
    reportedValueOf(argv, DATA_FLAG),
    DATA_CHOICES,
    (reported) => new UnreadableDataSource(reported),
  )
}

function issueStoreOf(argv: readonly string[]): FactoryIssueStore | undefined {
  return choiceIn(
    reportedValueOf(argv, ISSUES_FLAG),
    ISSUE_CHOICES,
    (reported) => new UnreadableIssueStore(reported),
  )
}

function choiceIn<TChoice extends string>(
  reported: string | undefined,
  choices: readonly TChoice[],
  unreadable: (reported: string) => Error,
): TChoice | undefined {
  if (reported === undefined) {
    return undefined
  }
  const matched = choices.find((choice) => choice === reported)
  if (matched === undefined) {
    throw unreadable(reported)
  }
  return matched
}

function reportedValueOf(argv: readonly string[], flag: string): string | undefined {
  const named = argv.find((argument) => argument.startsWith(`${flag}=`))
  if (named === undefined) {
    return undefined
  }
  return named.slice(flag.length + 1)
}

function artifactsDirectoryOf(
  dataSource: FactoryDataSource,
  argv: readonly string[],
  sandboxDirectory: string,
): string {
  switch (dataSource) {
    case 'sandbox':
      return sandboxPathsIn(sandboxDirectory).artifactsDirectory
    case 'real':
      return realArtifactsDirectoryOf(argv)
  }
}

/**
 * The PRDs a run that reads the real planning serves. A run that names its own directory reads that
 * one, so an owner can point the factory at the PRDs this repository keeps today while the migration
 * is still a branch.
 */
function realArtifactsDirectoryOf(argv: readonly string[]): string {
  const flagIndex = argv.indexOf(ARTIFACTS_DIRECTORY_FLAG)
  if (flagIndex === -1) {
    return LIVE_ARTIFACTS_DIRECTORY
  }
  const reported = argv[flagIndex + 1]
  if (reported === undefined) {
    throw new MissingArtifactsDirectoryValue()
  }
  return reported
}

function portOf(argv: readonly string[]): number {
  return (
    positivePortIn(argv, PORT_FLAG, {
      whenMissing: () => new MissingPortValue(),
      whenUnreadable: (reported) => new UnreadablePort(reported),
    }) ?? DEFAULT_PORT
  )
}

/**
 * The port the page listens on when the run serves the sources. It is the run's own choice rather
 * than a constant because a person may already have the default one, and a rehearsal of two runs at
 * once needs each page on its own port.
 */
function webPortOf(argv: readonly string[]): number {
  return (
    positivePortIn(argv, WEB_PORT_FLAG, {
      whenMissing: () => new MissingWebPortValue(),
      whenUnreadable: (reported) => new UnreadableWebPort(reported),
    }) ?? DEFAULT_WEB_PORT
  )
}

interface PortFaults {
  readonly whenMissing: () => Error
  readonly whenUnreadable: (reported: string) => Error
}

function positivePortIn(
  argv: readonly string[],
  flag: string,
  faults: PortFaults,
): number | undefined {
  const valueIndex = argv.indexOf(flag)
  if (valueIndex === -1) {
    return undefined
  }
  const reported = argv[valueIndex + 1]
  if (reported === undefined) {
    throw faults.whenMissing()
  }
  const port = Number.parseInt(reported, 10)
  if (Number.isNaN(port) || port <= 0) {
    throw faults.whenUnreadable(reported)
  }
  return port
}
