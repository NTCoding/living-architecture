import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'

/** @riviere-role value-object */
export class AttributedRun {
  declare private readonly brand: 'AttributedRun'

  private constructor(
    private readonly run: ExecutionRunSummary,
    private readonly epicSlug: string | undefined,
    private readonly ticket:
      | { readonly title: string; readonly url: string; readonly state: 'open' | 'closed' }
      | undefined,
  ) {}

  static fromRun(
    run: ExecutionRunSummary,
    attribution: {
      readonly epics: readonly {
        readonly slug: string
        readonly githubIssueNumbers: readonly number[]
      }[]
      readonly tickets: readonly {
        readonly number: number
        readonly title: string
        readonly url: string
        readonly state: 'open' | 'closed'
      }[]
    },
  ): AttributedRun {
    return new AttributedRun(
      run,
      attribution.epics.find((epic) => epic.githubIssueNumbers.includes(run.issueNumber))?.slug,
      attribution.tickets.find((ticket) => ticket.number === run.issueNumber),
    )
  }

  toSummary(): ExecutionRunSummary {
    return {
      ...this.run,
      ...(this.epicSlug === undefined ? {} : { epicSlug: this.epicSlug }),
      ...(this.ticket === undefined
        ? {}
        : {
            title: this.ticket.title,
            issueUrl: this.ticket.url,
            issueClosed: this.ticket.state === 'closed',
          }),
    }
  }
}
