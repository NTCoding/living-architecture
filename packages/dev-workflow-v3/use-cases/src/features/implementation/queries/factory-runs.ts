import { PersonRequest, RunId } from '@living-architecture/dev-workflow-v3-domain-model'

/** @riviere-role query-model-value */
export interface FactoryRun {
  readonly runId: string
  /** The number of the issue or the pull request, or null when the factory didn't name the run. */
  readonly number: number | null
  readonly status: string
  readonly startedAt: string
  /** What the run waits for, or null when it doesn't wait or when nobody can continue it. */
  readonly waitsFor: 'question' | 'stopped' | 'plan' | 'responses' | null
}

/**
 * The runs of the factory, oldest first.
 *
 * @riviere-role query-model
 */
export class FactoryRuns {
  private constructor(readonly runs: readonly FactoryRun[]) {}

  static from(
    saved: readonly {
      readonly runId: string
      readonly status: string
      readonly createdAt: string
      readonly suspendPayload: unknown
    }[],
  ): FactoryRuns {
    return new FactoryRuns(
      saved
        .map(({ runId, status, createdAt, suspendPayload }) => ({
          runId,
          number: RunId.parseIfKnown(runId)?.number() ?? null,
          status,
          startedAt: createdAt,
          waitsFor: PersonRequest.parseIfKnown(suspendPayload)?.kind() ?? null,
        }))
        .sort((first, second) => first.startedAt.localeCompare(second.startedAt)),
    )
  }

  waiting(): FactoryRuns {
    return new FactoryRuns(this.runs.filter((run) => run.status === 'suspended'))
  }
}
