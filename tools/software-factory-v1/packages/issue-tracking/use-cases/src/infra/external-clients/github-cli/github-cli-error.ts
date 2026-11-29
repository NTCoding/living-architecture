/** @riviere-role external-client-error */
export class GitHubCliUnavailableError extends Error {
  constructor(readonly reason: string) {
    super(`GitHub CLI is unavailable: ${reason}`)
    this.name = 'GitHubCliUnavailableError'
  }
}
