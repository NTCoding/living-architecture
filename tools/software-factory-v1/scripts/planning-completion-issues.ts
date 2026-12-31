import type { CreateDeliveryPlanTickets } from '@software-factory/issue-tracking-use-cases'
import type {
  AgentRequestSnapshot,
  PlanningStage,
} from '@software-factory/planning-published-language'
import type {
  EpicWorkspaceQueryModel,
  LinkEpicGithubIssues,
  WritePlanningDocument,
} from '@software-factory/planning-use-cases'
import { servedAndCompleted, type AgentRequestCompletion } from './agent-request-completion'

const EPIC_ISSUE_LABELS = ['factory'] as const

/**
 * The stage-moved requests that listing the deliveries and opening one issue for each serves: the
 * move into task creation, which produces no document and asks no questions, and the move into
 * planning complete, which asks for nothing else. A stage that asks nothing still has its request
 * served when its work is done, so no request outlives the work it stood for.
 */
const ISSUE_OPENING_STAGES: readonly PlanningStage[] = ['task-creation', 'planning-complete']

/** What opening one epic's issues needs: the commands that open them and the one that serves them. */
export interface IssueOpeningCommands extends AgentRequestCompletion {
  readonly createDeliveryPlanTickets: Pick<CreateDeliveryPlanTickets, 'execute'>
  readonly writeDocument: Pick<WritePlanningDocument, 'execute'>
  readonly linkGithubIssues: Pick<LinkEpicGithubIssues, 'execute'>
}

export interface IssueOpeningInput {
  readonly epicSlug: string
  readonly workspace: EpicWorkspaceQueryModel
  readonly commands: IssueOpeningCommands
  readonly nowIso: string
}

function movesServedByIssueOpening(
  requests: readonly AgentRequestSnapshot[],
): readonly PlanningStage[] {
  return requests
    .filter((request) => request.job === 'stage-moved')
    .map((request) => request.stage)
    .filter((stage) => ISSUE_OPENING_STAGES.includes(stage))
}

/**
 * The line the run logs once every move the work served is completed. Each line carries the one
 * before it, so a move the factory refuses is named while the rest are still completed.
 */
async function servedStageMoves(input: {
  readonly commands: IssueOpeningCommands
  readonly epicSlug: string
  readonly stages: readonly PlanningStage[]
  readonly served: string
}): Promise<string> {
  return input.stages.reduce<Promise<string>>(
    async (served, stage) =>
      servedAndCompleted(
        input.commands,
        { epicSlug: input.epicSlug, job: 'stage-moved', stage },
        await served,
      ),
    Promise.resolve(input.served),
  )
}

/**
 * What the agent does once the epic is at planning complete: it lists the deliveries, opens one
 * issue for each deliverable that has none, writes every number beside its deliverable and records
 * the issues on the epic. The stage-moved requests that work stood for are served by it, whether it
 * opened every issue now or found each one already open, so none of them outlives the work.
 */
export async function openIssuesForCompletedPlanning(
  input: IssueOpeningInput,
): Promise<string | undefined> {
  const { epicSlug, workspace, commands, nowIso } = input
  if (workspace.epic.stage !== 'planning-complete') {
    return undefined
  }
  const delivery = workspace.documents.find((doc) => doc.docType === 'delivery')
  if (delivery === undefined || delivery.status === 'missing') {
    return undefined
  }
  const milestoneTitle = workspace.epic.githubMilestone ?? epicSlug
  const created = await commands.createDeliveryPlanTickets.execute({
    epicSlug,
    deliveryMarkdown: delivery.markdown,
    milestoneTitle,
    labels: EPIC_ISSUE_LABELS,
    recordedIssueNumbers: workspace.epic.githubIssueNumbers,
    nowIso,
  })
  const issueCount = created.createdTickets.length
  const movesServed = movesServedByIssueOpening(workspace.agentRequests)
  if (issueCount === 0 && movesServed.length === 0) {
    return undefined
  }
  if (issueCount > 0) {
    await commands.writeDocument.execute({
      epicSlug,
      docType: 'delivery',
      markdown: created.deliveryMarkdown,
      expectedRevision: delivery.revision,
      status: delivery.status,
      nowIso,
    })
    await commands.linkGithubIssues.execute({
      epicSlug,
      githubMilestone: milestoneTitle,
      githubIssueNumbers: created.githubIssueNumbers,
      nowIso,
    })
  }
  const served =
    issueCount === 0
      ? `listed the deliveries of ${epicSlug}, every one of them already an issue`
      : `created ${String(issueCount)} issues for ${epicSlug}`
  return servedStageMoves({ commands, epicSlug, stages: movesServed, served })
}
