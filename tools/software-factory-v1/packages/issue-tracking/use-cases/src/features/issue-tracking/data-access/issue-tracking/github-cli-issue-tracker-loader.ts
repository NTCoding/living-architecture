import {
  IssueTrackerUnavailableError,
  type ChangeRequest,
  type ChangeRequestState,
  type ReviewDecision,
  type TicketState,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { GitHubCliClient } from '../../../../infra/external-clients/github-cli/github-cli-client'
import { GitHubCliUnavailableError } from '../../../../infra/external-clients/github-cli/github-cli-error'
import type {
  GitHubIssueRecord,
  GitHubIssueState,
} from '../../../../infra/external-clients/github-cli/github-issue'
import type {
  GitHubPullRequestRecord,
  GitHubPullRequestState,
  GitHubReviewDecision,
} from '../../../../infra/external-clients/github-cli/github-pull-request'
import type { ChangeRequestsSnapshot } from '../../queries/change-requests-snapshot'
import type { TrackedTicketsSnapshot } from '../../queries/tracked-tickets-snapshot'

const TICKET_STATE_BY_GITHUB_ISSUE_STATE: Readonly<Record<GitHubIssueState, TicketState>> = {
  OPEN: 'open',
  CLOSED: 'closed',
}

const CHANGE_REQUEST_STATE_BY_GITHUB_PULL_REQUEST_STATE: Readonly<
  Record<GitHubPullRequestState, ChangeRequestState>
> = {
  OPEN: 'open',
  MERGED: 'merged',
  CLOSED: 'closed',
}

const REVIEW_DECISION_BY_GITHUB_DECISION: Readonly<
  Record<GitHubReviewDecision, ReviewDecision | undefined>
> = {
  '': undefined,
  APPROVED: 'approved',
  CHANGES_REQUESTED: 'changes-requested',
  REVIEW_REQUIRED: 'review-required',
}

/** @riviere-role query-model-loader */
export class GitHubCliIssueTrackerLoader {
  constructor(private readonly client: GitHubCliClient) {}

  async loadTicketsByMilestone(milestoneName: string): Promise<TrackedTicketsSnapshot> {
    try {
      return {
        tickets: (await this.client.listIssuesByMilestone(milestoneName)).map(toTrackedTicket),
      }
    } catch (error) {
      return trackerUnavailable(error)
    }
  }

  async loadOpenTickets(): Promise<TrackedTicketsSnapshot> {
    try {
      return { tickets: (await this.client.listOpenIssues()).map(toTrackedTicket) }
    } catch (error) {
      return trackerUnavailable(error)
    }
  }

  async loadTicketsByNumbers(numbers: readonly number[]): Promise<TrackedTicketsSnapshot> {
    try {
      const issues = await Promise.all(numbers.map((number) => this.client.getIssue(number)))
      return {
        tickets: issues.map(toTrackedTicket),
      }
    } catch (error) {
      return trackerUnavailable(error)
    }
  }

  async loadOpenChangeRequests(): Promise<ChangeRequestsSnapshot> {
    try {
      return {
        changeRequests: (await this.client.listPullRequests('open')).map(toChangeRequest),
      }
    } catch (error) {
      return trackerUnavailable(error)
    }
  }

  async loadChangeRequestsForTickets(numbers: readonly number[]): Promise<ChangeRequestsSnapshot> {
    if (numbers.length === 0) {
      return { changeRequests: [] }
    }
    const wanted = new Set(numbers)
    try {
      const changeRequests = (await this.client.listPullRequests('all')).map(toChangeRequest)
      return {
        changeRequests: changeRequests.filter((changeRequest) =>
          changeRequest.linkedTicketNumbers.some((number) => wanted.has(number)),
        ),
      }
    } catch (error) {
      return trackerUnavailable(error)
    }
  }
}

function toTrackedTicket(record: GitHubIssueRecord): TrackedTicket {
  return {
    number: record.number,
    title: record.title,
    state: TICKET_STATE_BY_GITHUB_ISSUE_STATE[record.state],
    url: record.url,
    ...(record.milestone === null ? {} : { milestoneTitle: record.milestone.title }),
    labels: record.labels.map((label) => label.name),
    assignees: record.assignees.map((assignee) => assignee.login),
    updatedAt: record.updatedAt,
  }
}

function toChangeRequest(record: GitHubPullRequestRecord): ChangeRequest {
  const reviewDecision = REVIEW_DECISION_BY_GITHUB_DECISION[record.reviewDecision]
  return {
    number: record.number,
    title: record.title,
    state: CHANGE_REQUEST_STATE_BY_GITHUB_PULL_REQUEST_STATE[record.state],
    isDraft: record.isDraft,
    url: record.url,
    linkedTicketNumbers: record.closingIssuesReferences.map((reference) => reference.number),
    ...(reviewDecision === undefined ? {} : { reviewDecision }),
    updatedAt: record.updatedAt,
  }
}

function trackerUnavailable(error: unknown): never {
  if (error instanceof GitHubCliUnavailableError) {
    throw new IssueTrackerUnavailableError(error.reason)
  }
  throw error
}
