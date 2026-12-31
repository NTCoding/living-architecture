import {
  readGithubPullRequestDetails,
  readGithubReviewThreads,
} from '../../../../infra/external-clients/github/pull-request-conversation'
import type {
  CommandOutput,
  CommandRequest,
} from '../../../../infra/external-clients/process/run-command'
import { OpenReviewThreads } from '../../queries/open-review-threads'

/** @riviere-role query-model-loader */
export class OpenReviewThreadsLoader {
  constructor(
    private readonly runCommand: (request: CommandRequest) => Promise<CommandOutput>,
    private readonly workingDirectory: string,
  ) {}

  async load(pullRequestNumber: number): Promise<OpenReviewThreads> {
    const request = { workingDirectory: this.workingDirectory, pullRequestNumber }
    const { number, url } = await readGithubPullRequestDetails(this.runCommand, request)
    return OpenReviewThreads.parse(
      { number, url },
      await readGithubReviewThreads(this.runCommand, request),
    )
  }
}
