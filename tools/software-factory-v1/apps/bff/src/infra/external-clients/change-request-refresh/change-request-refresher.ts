import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'

/** @riviere-role external-client-model */
export interface ChangeRequestSource {
  readAllChangeRequests(): Promise<readonly ChangeRequest[]>
}

/** @riviere-role external-client-model */
export interface ChangeRequestRefresherOptions {
  readonly intervalMilliseconds: number
  readonly reportFailure?: ((error: unknown) => void) | undefined
}

/**
 * @riviere-role external-client-service
 * @riviere-role-justification Re-reading the tracker on a clock is a lifetime concern of the process the BFF runs in, so it sits beside the other periodic edge read instead of inside the tracker client every consumer shares.
 */
export class ChangeRequestRefresher {
  private readonly intervalMilliseconds: number
  private readonly reportFailure: (error: unknown) => void
  private timer: ReturnType<typeof setInterval> | null = null

  constructor(
    private readonly source: ChangeRequestSource,
    options: ChangeRequestRefresherOptions,
  ) {
    this.intervalMilliseconds = options.intervalMilliseconds
    this.reportFailure = options.reportFailure ?? reportFailureToStderr
  }

  start(): void {
    if (this.timer !== null) {
      return
    }
    this.timer = setInterval(() => {
      void this.refresh()
    }, this.intervalMilliseconds)
    void this.refresh()
  }

  stop(): void {
    if (this.timer === null) {
      return
    }
    clearInterval(this.timer)
    this.timer = null
  }

  private async refresh(): Promise<void> {
    try {
      await this.source.readAllChangeRequests()
    } catch (error) {
      this.reportFailure(error)
    }
  }
}

function reportFailureToStderr(error: unknown): void {
  console.error(error)
}
