import type { CommentOnPullRequest } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/comment-on-pull-request'
import { createGithubConversationComment } from '../../../../infra/external-clients/github/conversation-comment'
import type {
  CommandOutput,
  CommandRequest,
} from '../../../../infra/external-clients/process/run-command'

/**
 * @riviere-role domain-port-adapter
 */
export function commentOnPullRequestWithGithub(dependencies: {
  readonly runCommand: (request: CommandRequest) => Promise<CommandOutput>
  readonly workingDirectory: string
}): CommentOnPullRequest {
  return async (request) =>
    await createGithubConversationComment(dependencies.runCommand, {
      workingDirectory: dependencies.workingDirectory,
      number: request.pullRequestNumber,
      body: request.body,
    })
}
