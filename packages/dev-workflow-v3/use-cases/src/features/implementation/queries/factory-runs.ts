import { PersonRequest, RunHistory, RunId } from '@living-architecture/dev-workflow-v3-domain-model'

/** @riviere-role query-model-value */
export interface FactoryRun {
  readonly runId: string
  /** The number of the issue or the pull request, or null when the factory didn't name the run. */
  readonly number: number | null
  /** The status in Mastra, or stopped when the process of the run is gone before it finished. */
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
  private constructor(
    readonly runs: readonly FactoryRun[],
    private readonly history: RunHistory,
  ) {}

  static from(
    saved: readonly {
      readonly runId: string
      readonly status: string
      readonly createdAt: string
      readonly suspendPayload: unknown
    }[],
    isWorkedOn: (number: number) => boolean,
  ): FactoryRuns {
    const history = RunHistory.fromIds(saved.map((run) => run.runId))
    return new FactoryRuns(
      saved
        .map(({ runId, status, createdAt, suspendPayload }) => {
          const number = RunId.parseIfKnown(runId)?.number() ?? null
          const needsProcess = status === 'running' && number !== null
          const hasProcess =
            needsProcess && isNewest({ runId, number }, history) && isWorkedOn(number)
          return {
            runId,
            number,
            status: needsProcess && !hasProcess ? 'stopped' : status,
            startedAt: createdAt,
            waitsFor: PersonRequest.parseIfKnown(suspendPayload)?.kind() ?? null,
          }
        })
        .sort((first, second) => first.startedAt.localeCompare(second.startedAt)),
      history,
    )
  }

  /** The runs that a person can continue. A newer attempt replaces the older ones. */
  waiting(): FactoryRuns {
    return new FactoryRuns(
      this.runs.filter(
        (run) =>
          (run.status === 'suspended' || run.status === 'stopped') && isNewest(run, this.history),
      ),
      this.history,
    )
  }
}

function isNewest(run: Pick<FactoryRun, 'runId' | 'number'>, history: RunHistory): boolean {
  return run.number === null || history.newest(run.number)?.value() === run.runId
}
