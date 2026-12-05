/** @riviere-role external-client-error */
export class MastraRowParseError extends Error {
  constructor(
    readonly operation: string,
    readonly issues: string,
  ) {
    super(`Mastra SQLite returned a row that does not match ${operation}: ${issues}`)
    this.name = 'MastraRowParseError'
  }
}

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
