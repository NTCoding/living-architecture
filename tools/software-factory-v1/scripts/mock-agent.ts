import {
  IssueTrackerUnavailableError,
  type DeliveryTicketDraft,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import {
  CreateDeliveryPlanTickets,
  GitHubCliClient,
  GitHubCliUnavailableError,
  type GitHubIssueRecord,
} from '@software-factory/issue-tracking-use-cases'
import {
  createGhCommandRunner,
  ensureJsonIssueTicket,
} from '@software-factory/issue-tracking-use-cases/node'
import {
  CompleteAgentRequest,
  CreateCommentThread,
  EpicListLoader,
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  LinkEpicGithubIssues,
  ListEpics,
  PublishPlanningStageQuestions,
  RecordAgentEdit,
  WritePlanningDocument,
  type EpicWorkspaceQueryModel,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import type { AgentRequestCompletion } from './agent-request-completion'
import { parseMockAgentOptions, type MockAgentOptions } from './mock-agent-options'
import { openIssuesForCompletedPlanning } from './planning-completion-issues'
import { STAGE_INSTRUCTIONS_DIRECTORY } from './stage-instructions'
import {
  nextStageMove,
  standInThinkingAt,
  type StageThinking,
  type StageWorkCommands,
} from './stage-work'
import type { StageWriting } from './stage-writing'
import { stageWritingFromEnvironment } from './stage-writings'

const POLL_INTERVAL_MS = 600

interface MockAgentDependencies extends StageWorkCommands, AgentRequestCompletion {
  readonly getEpicWorkspace: Pick<GetEpicWorkspace, 'execute'>
  readonly linkGithubIssues: Pick<LinkEpicGithubIssues, 'execute'>
  readonly createDeliveryPlanTickets: Pick<CreateDeliveryPlanTickets, 'execute'>
  readonly stageWriting: StageWriting
}

async function acknowledgeNotifiedRequests(input: {
  readonly epicSlug: string
  readonly workspace: EpicWorkspaceQueryModel
  readonly deps: MockAgentDependencies
  readonly thinking: StageThinking
}): Promise<string | undefined> {
  const notified = input.workspace.agentRequests.find((request) => request.job === 'agent-notified')
  if (notified === undefined) {
    return undefined
  }
  if (!input.thinking.hasThoughtLongEnough(`${input.epicSlug}:${notified.stage}:agent-notified`)) {
    return undefined
  }
  await input.deps.completeAgentRequest.execute({
    epicSlug: input.epicSlug,
    job: 'agent-notified',
    stage: notified.stage,
  })
  return `reviewed edits for ${notified.stage} of ${input.epicSlug}`
}

async function nextMoveFor(
  epicSlug: string,
  deps: MockAgentDependencies,
): Promise<string | undefined> {
  const workspace = await deps.getEpicWorkspace.execute({ epicSlug })
  const thinking = standInThinkingAt(Date.parse(deps.nowIso))
  const acknowledged = await acknowledgeNotifiedRequests({ epicSlug, workspace, deps, thinking })
  if (acknowledged !== undefined) {
    return acknowledged
  }
  const createdIssues = await openIssuesForCompletedPlanning({
    epicSlug,
    workspace,
    commands: deps,
    nowIso: deps.nowIso,
  })
  if (createdIssues !== undefined) {
    return createdIssues
  }
  return nextStageMove({
    epicSlug,
    workspace,
    commands: deps,
    stageWriting: deps.stageWriting,
    thinking,
  })
}

/**
 * One pass of the mock agent. The sandbox has no agent of its own, so this stands in for it the
 * way the fixture issue tracker stands in for GitHub: it asks the stage's opening round as the
 * stage opens, follows it up with a round read from your answers, and then writes the draft and the
 * one comment it had to make.
 */
export async function runMockAgentOnce(input: {
  readonly artifactsDirectory: string
  readonly createDeliveryTicket: (draft: DeliveryTicketDraft) => Promise<TrackedTicket>
  readonly nowIso: string
  readonly stageWriting: StageWriting
}): Promise<readonly string[]> {
  const storage = new GitFilesystemPlanningStorageClient({
    artifactsDirectory: input.artifactsDirectory,
  })
  const epics = new EpicRepository(storage)
  const deps: MockAgentDependencies = {
    nowIso: input.nowIso,
    publishQuestions: new PublishPlanningStageQuestions(epics),
    writeDocument: new WritePlanningDocument(epics),
    getEpicWorkspace: new GetEpicWorkspace(new EpicWorkspaceLoader(storage)),
    createCommentThread: new CreateCommentThread(epics),
    recordAgentEdit: new RecordAgentEdit(epics),
    completeAgentRequest: new CompleteAgentRequest(epics),
    linkGithubIssues: new LinkEpicGithubIssues(epics),
    createDeliveryPlanTickets: new CreateDeliveryPlanTickets(input.createDeliveryTicket),
    stageWriting: input.stageWriting,
    stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
  }
  const activeEpics = await new ListEpics(new EpicListLoader(storage)).execute({
    archiveState: 'active',
  })
  const moves = await Promise.all(activeEpics.epics.map((epic) => nextMoveFor(epic.slug, deps)))
  return moves.filter((move): move is string => move !== undefined)
}

function toTrackedTicket(record: GitHubIssueRecord): TrackedTicket {
  return {
    number: record.number,
    title: record.title,
    state: record.state === 'OPEN' ? 'open' : 'closed',
    url: record.url,
    ...(record.milestone === null ? {} : { milestoneTitle: record.milestone.title }),
    labels: record.labels.map((label) => label.name),
    updatedAt: record.updatedAt,
  }
}

function deliveryTicketWriter(
  options: MockAgentOptions,
): (draft: DeliveryTicketDraft) => Promise<TrackedTicket> {
  if (options.issueTracker === 'fixture') {
    return async (draft) => ensureJsonIssueTicket(options.issuesFilePath, draft)
  }
  const client = new GitHubCliClient(createGhCommandRunner())
  return async (draft) => {
    try {
      return toTrackedTicket(
        await client.ensureIssue({
          title: draft.title,
          body: draft.body,
          milestoneTitle: draft.milestoneTitle,
          labels: draft.labels,
        }),
      )
    } catch (error) {
      if (error instanceof GitHubCliUnavailableError) {
        throw new IssueTrackerUnavailableError(error.reason)
      }
      throw error
    }
  }
}

export function startMockAgent(options: MockAgentOptions): void {
  const stageWriting = stageWritingFromEnvironment()
  const createDeliveryTicket = deliveryTicketWriter(options)
  const tick = (): void => {
    void runMockAgentOnce({
      artifactsDirectory: options.artifactsDirectory,
      createDeliveryTicket,
      nowIso: new Date().toISOString(),
      stageWriting,
    })
      .then((moves) => moves.forEach((move) => console.log(`[mock agent] ${move}`)))
      .catch((error: unknown) => console.error('[mock agent] failed', error))
      .finally(() => {
        setTimeout(tick, POLL_INTERVAL_MS)
      })
  }
  tick()
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const options = parseMockAgentOptions(process.argv.slice(2))
  startMockAgent(options)
  console.log('[mock agent] watching', options.artifactsDirectory)
}
