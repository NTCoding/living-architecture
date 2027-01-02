import { RunId } from './run-id'

/**
 * The ids of the runs that the factory already did.
 *
 * @riviere-role value-object
 */
export class RunHistory {
  declare private readonly brand: 'RunHistory'

  private constructor(private readonly ids: readonly RunId[]) {}

  /** Leaves out an id that the factory didn't give, like the id of a run from the Mastra UI. */
  static fromIds(ids: readonly string[]): RunHistory {
    return new RunHistory(ids.map((id) => RunId.parseIfKnown(id)).filter((id) => id !== null))
  }

  nextAttempt(kind: 'issue' | 'pull-request', number: number): RunId {
    const first = RunId.fromAttempt(kind, number, 1)
    const attempts = this.ids
      .filter((id) => id.subject() === first.subject())
      .map((id) => id.attempt())
    return RunId.fromAttempt(kind, number, Math.max(0, ...attempts) + 1)
  }

  /** The latest attempt for an issue or a pull request, or null when it never had a run. */
  newest(number: number): RunId | null {
    const [newest] = this.ids
      .filter((id) => id.number() === number)
      .sort((first, second) => second.attempt() - first.attempt())
    return newest ?? null
  }
}
