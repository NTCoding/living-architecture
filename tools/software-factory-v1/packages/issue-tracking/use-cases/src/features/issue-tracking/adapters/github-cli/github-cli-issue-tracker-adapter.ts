import type {
  DeliveryTicketCreationPort,
  IssueTrackerPort,
} from '@software-factory/issue-tracking-domain-model'
import {
  IssueTrackerUnavailableError,
  type ChangeRequest,
  type ChangeRequestState,
  type DeliveryTicketDraft,
  type ReviewDecision,
  type TicketState,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { GitHubCliClient } from '../../../../infra/external-clients/github-cli/github-cli-client'
import { GitHubCliUnavailableError } from '../../../../infra/external-clients/github-cli/github-cli-error'
import type {
  GitHubIssueRecord,
  GitHubIssueState,
  GitHubPullRequestRecord,
  GitHubPullRequestState,
  GitHubReviewDecision,
} from '../../../../infra/external-clients/github-cli/github-cli-model'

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

/**
 * @riviere-role domain-port-adapter
 * @riviere-role-justification The GitHub CLI is the tracker this app reads and opens issues in today, so both tracker ports are implemented against gh alone.
 */
export class GitHubCliIssueTrackerAdapter implements IssueTrackerPort, DeliveryTicketCreationPort {
  constructor(private readonly client: GitHubCliClient) {}

  refresh(): void {
    this.client.refresh()
  }

  async listTicketsByMilestone(milestoneName: string): Promise<readonly TrackedTicket[]> {
    try {
      return (await this.client.listIssuesByMilestone(milestoneName)).map(toTrackedTicket)
    } catch (error) {
      return trackerUnavailable(error)
    }
  }

  async listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]> {
    try {
      const issues = await Promise.all(numbers.map((number) => this.client.getIssue(number)))
      return issues.map(toTrackedTicket)
    } catch (error) {
      return trackerUnavailable(error)
    }
  }

  async listOpenChangeRequests(): Promise<readonly ChangeRequest[]> {
    try {
      return (await this.client.listPullRequests('open')).map(toChangeRequest)
    } catch (error) {
      return trackerUnavailable(error)
    }
  }

  async listChangeRequestsForTickets(
    numbers: readonly number[],
  ): Promise<readonly ChangeRequest[]> {
    if (numbers.length === 0) {
      return []
    }
    const wanted = new Set(numbers)
    const changeRequests = await this.readAllChangeRequests()
    return changeRequests.filter((changeRequest) =>
      changeRequest.linkedTicketNumbers.some((number) => wanted.has(number)),
    )
  }

  async readAllChangeRequests(): Promise<readonly ChangeRequest[]> {
    try {
      return (await this.client.listPullRequests('all')).map(toChangeRequest)
    } catch (error) {
      return trackerUnavailable(error)
    }
  }

  async createDeliveryTicket(draft: DeliveryTicketDraft): Promise<TrackedTicket> {
    try {
      const alreadyOpened = (await this.client.listIssuesByMilestone(draft.milestoneTitle)).find(
        (record) => record.title === draft.title,
      )
      if (alreadyOpened !== undefined) {
        return toTrackedTicket(alreadyOpened)
      }
      const record = await this.client.createIssue({
        title: draft.title,
        body: draft.body,
        milestoneTitle: draft.milestoneTitle,
        labels: draft.labels,
      })
      return toTrackedTicket(record)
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
