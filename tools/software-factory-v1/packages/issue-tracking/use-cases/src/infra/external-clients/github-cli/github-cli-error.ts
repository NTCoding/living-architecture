/** @riviere-role external-client-error */
export class GitHubCliUnavailableError extends Error {
  constructor(readonly reason: string) {
    super(`The gh command failed: ${reason}`)
    this.name = 'GitHubCliUnavailableError'
  }
}
