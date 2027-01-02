/** @riviere-role data-access-error */
export class AgentRequestNotFoundError extends Error {
  constructor(slug: string, job: string, stage: string) {
    super(
      `Epic '${slug}' has no '${job}' request waiting for stage '${stage}', so the agent completed it already or never asked for it.`,
    )
    this.name = 'AgentRequestNotFoundError'
  }
}
