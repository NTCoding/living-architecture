import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'

/** @riviere-role query-model-value */
export interface TelemetryAttributionEpic {
  readonly slug: string
  readonly githubIssueNumbers: readonly number[]
}

/** @riviere-role query-model-value */
export interface TelemetryAttributionTicket {
  readonly number: number
  readonly title: string
  readonly url: string
  readonly state: 'open' | 'closed'
}

/** @riviere-role query-model-value */
export interface TelemetryAttributionSources {
  listEpics(): Promise<readonly TelemetryAttributionEpic[]>
  listTicketsByNumbers(
    issueNumbers: readonly number[],
  ): Promise<readonly TelemetryAttributionTicket[]>
}

/** @riviere-role query-model-value */
export interface ExecutionTelemetrySources {
  listRunSummaries(): Promise<readonly ExecutionRunSummary[]>
  readonly attribution?: TelemetryAttributionSources | undefined
}
