import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import type { GetEpicMilestoneTickets } from '@software-factory/issue-tracking-use-cases'
import { EpicNotFoundError, type EpicWorkspaceLoader } from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { readRequiredParameter } from '../../../../infra/http/http-requests'
import {
  notFoundResponse,
  okResponse,
  unavailableResponse,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface TicketsEntrypointInput {
  readonly getEpicMilestoneTickets: GetEpicMilestoneTickets
  readonly epicWorkspaceLoader: EpicWorkspaceLoader
}

/** @riviere-role http-entrypoint */
export function createTicketsEntrypoint(
  input: TicketsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    try {
      const workspace = await input.epicWorkspaceLoader.load(slug.value)
      const delivery = workspace.documents.find((document) => document.docType === 'delivery')
      const result = await input.getEpicMilestoneTickets.execute({
        epicSlug: slug.value,
        ...(delivery === undefined ? {} : { deliveryMarkdown: delivery.markdown }),
        ...(workspace.epic.githubMilestone === undefined
          ? {}
          : { githubMilestone: workspace.epic.githubMilestone }),
        githubIssueNumbers: workspace.epic.githubIssueNumbers,
      })
      return okResponse(context, {
        epicSlug: result.epicSlug,
        deliveryPlan: result.deliveryPlan,
        availability: result.availability,
        milestones: result.milestones,
        unassignedTickets: result.unassignedTickets,
        changeRequests: result.changeRequests,
      })
    } catch (error) {
      if (error instanceof EpicNotFoundError) {
        return notFoundResponse(context, error.message)
      }
      if (error instanceof IssueTrackerUnavailableError) {
        return unavailableResponse(context, error.message)
      }
      return unexpectedErrorResponse(context, error)
    }
  }
}
