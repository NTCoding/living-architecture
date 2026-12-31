/** @riviere-role external-client-error */
export class MastraSqliteReadError extends Error {
  constructor(
    readonly operation: string,
    readonly detail: string,
  ) {
    super(`Mastra SQLite failed to ${operation}: ${detail}`)
    this.name = 'MastraSqliteReadError'
  }
}
