import type { DeliveryTicketCreationPort } from '@software-factory/issue-tracking-domain-model'
import {
  CreateDeliveryPlanTickets,
  GitHubCliClient,
  GitHubCliIssueTrackerAdapter,
} from '@software-factory/issue-tracking-use-cases'
import {
  createGhCommandRunner,
  JsonFileIssueTrackerAdapter,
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
  RecordAgentEdit,
  WritePlanningDocument,
  type EpicWorkspaceQueryModel,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import { parseMockAgentOptions, type MockAgentOptions } from './mock-agent-options'
import { openIssuesForCompletedPlanning } from './planning-completion-issues'
import { STAGE_INSTRUCTIONS_DIRECTORY } from './stage-instructions'
import {
  nextStageMove,
  standInThinkingAt,
  type StageThinking,
  type StageWorkPorts,
} from './stage-work'
import type { StageWriting } from './stage-writing'
import { stageWritingFromEnvironment } from './stage-writings'

const POLL_INTERVAL_MS = 600

interface MockAgentDependencies extends StageWorkPorts {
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
    ports: deps,
    nowIso: deps.nowIso,
  })
  if (createdIssues !== undefined) {
    return createdIssues
  }
  return nextStageMove({
    epicSlug,
    workspace,
    ports: deps,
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
  readonly issueTracker: DeliveryTicketCreationPort
  readonly nowIso: string
  readonly stageWriting: StageWriting
}): Promise<readonly string[]> {
  const storage = new GitFilesystemPlanningStorageClient({
    artifactsDirectory: input.artifactsDirectory,
  })
  const epics = new EpicRepository(storage)
  const deps: MockAgentDependencies = {
    artifactsDirectory: input.artifactsDirectory,
    nowIso: input.nowIso,
    writeDocument: new WritePlanningDocument(epics),
    getEpicWorkspace: new GetEpicWorkspace(new EpicWorkspaceLoader(storage)),
    createCommentThread: new CreateCommentThread(epics),
    recordAgentEdit: new RecordAgentEdit(epics),
    completeAgentRequest: new CompleteAgentRequest(epics),
    linkGithubIssues: new LinkEpicGithubIssues(epics),
    createDeliveryPlanTickets: new CreateDeliveryPlanTickets(input.issueTracker),
    stageWriting: input.stageWriting,
    stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
  }
  const activeEpics = await new ListEpics(new EpicListLoader(storage)).execute({
    archiveState: 'active',
  })
  const moves = await Promise.all(activeEpics.epics.map((epic) => nextMoveFor(epic.slug, deps)))
  return moves.filter((move): move is string => move !== undefined)
}

function deliveryTicketWriter(options: MockAgentOptions): DeliveryTicketCreationPort {
  return options.issueTracker === 'fixture'
    ? new JsonFileIssueTrackerAdapter(options.issuesFilePath)
    : new GitHubCliIssueTrackerAdapter(new GitHubCliClient(createGhCommandRunner()))
}

export function startMockAgent(options: MockAgentOptions): void {
  const stageWriting = stageWritingFromEnvironment()
  const issueTracker = deliveryTicketWriter(options)
  const tick = (): void => {
    void runMockAgentOnce({
      artifactsDirectory: options.artifactsDirectory,
      issueTracker,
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
