/**
 * The files of one epic's plan in each place that can have them. Every file has the id that git
 * gives to its contents.
 * @riviere-role query-model
 */
export interface PlanFilesSnapshot {
  readonly inFactory: ReadonlyMap<string, string>
  readonly onMain: ReadonlyMap<string, string>
  readonly openPullRequest?:
    | {
        readonly number: number
        readonly url: string
        readonly files: ReadonlyMap<string, string>
      }
    | undefined
}
