import type { CommentOnIssue } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/comment-on-issue'
import { createGithubConversationComment } from '../../../../infra/external-clients/github/conversation-comment'
import type {
  CommandOutput,
  CommandRequest,
} from '../../../../infra/external-clients/process/run-command'

/**
 * @riviere-role domain-port-adapter
 */
export function commentOnIssueWithGithub(dependencies: {
  readonly runCommand: (request: CommandRequest) => Promise<CommandOutput>
  readonly workingDirectory: string
}): CommentOnIssue {
  return async (request) =>
    await createGithubConversationComment(dependencies.runCommand, {
      workingDirectory: dependencies.workingDirectory,
      number: request.issueNumber,
      body: request.body,
    })
}
