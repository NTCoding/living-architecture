/** @riviere-role domain-error */
export class ExecutionRunNotFoundError extends Error {
  constructor(runId: string) {
    super(`Execution run '${runId}' was not found.`)
    this.name = 'ExecutionRunNotFoundError'
  }
}
