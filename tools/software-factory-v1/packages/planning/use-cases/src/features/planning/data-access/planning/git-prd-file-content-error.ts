/** @riviere-role data-access-error */
export class GitPrdFileContentError extends Error {
  constructor(
    readonly filePath: string,
    readonly reason: string,
  ) {
    super(`Cannot read the planning file '${filePath}': ${reason}`)
    this.name = 'GitPrdFileContentError'
  }
}
