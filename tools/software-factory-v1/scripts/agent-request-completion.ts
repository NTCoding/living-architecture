import {
  AgentRequestNotFoundError,
  type CompleteAgentRequest,
  type CompleteAgentRequestInput,
} from '@software-factory/planning-use-cases'

/** The one thing completing a request needs: the command that completes it. */
export interface AgentRequestCompletion {
  readonly completeAgentRequest: Pick<CompleteAgentRequest, 'execute'>
}

/**
 * The line the run logs once the request whose work it served is complete. The factory refuses a
 * completion for a request it is not waiting on, which is the ordinary answer for a stage that was
 * served its round already, so the refusal is named in the line instead of thrown: the epic's next
 * move and every other epic carry on.
 */
export async function servedAndCompleted(
  completion: AgentRequestCompletion,
  request: CompleteAgentRequestInput,
  served: string,
): Promise<string> {
  try {
    await completion.completeAgentRequest.execute(request)
    return served
  } catch (error) {
    if (!(error instanceof AgentRequestNotFoundError)) {
      throw error
    }
    return `${served}, but the factory was not waiting on ${request.job} for ${request.stage}`
  }
}
