import {
  GitHubCliUnavailableError,
  type GitHubCliClient,
} from '@software-factory/issue-tracking-use-cases'
import { DeliveryPlan, PlanningProgress } from '@software-factory/planning-domain-model'
import type {
  CommentThreadSnapshot,
  PlannedDeliverable,
  PlanningDocumentSnapshot,
} from '@software-factory/planning-published-language'
import type {
  CreateCommentThread,
  EpicWorkspaceQueryModel,
  RecordDeliverableIssue,
} from '@software-factory/planning-use-cases'
import { acceptedIssue } from './issue-acceptance'
import { milestoneLineOf } from './issue-prompt'
import type { PlanningPath } from './planning-paths'
import { approvedArtefactsBefore } from './stage-approved-artefacts'
import { issueRulesOf } from './stage-instructions'
import type { IssueBriefing, StageWriting } from './stage-writing'

const LABEL_COLOR = '5319e7'
const BLOCKED_ANSWER = /^BLOCK\b/u

/**
 * The next deliverable of one epic that has no GitHub issue, and everything its issue is written from.
 * @riviere-role main
 */
export interface IssueWorkPending {
  readonly working: { readonly epicSlug: string }
  readonly githubMilestone: string
  readonly briefing: IssueBriefing
}

/** @riviere-role main */
export interface IssueWorkCommands {
  readonly nowIso: string
  readonly gitHub: Pick<GitHubCliClient, 'ensureIssue' | 'ensureLabel' | 'ensureMilestone'>
  readonly recordDeliverableIssue: Pick<RecordDeliverableIssue, 'execute'>
  readonly createCommentThread: Pick<CreateCommentThread, 'execute'>
}

/**
 * The issue the epic waits on the agent for, or nothing when every deliverable has one. A comment
 * that is still open on the delivery plan can change what an issue has to say, so the issues wait
 * until the person has resolved it.
 * @riviere-role main
 */
export function pendingIssueWorkOf(input: {
  readonly epicSlug: string
  readonly workspace: EpicWorkspaceQueryModel
  readonly stageInstructionsDirectory: string
  readonly paths: readonly PlanningPath[]
}): IssueWorkPending | undefined {
  const { epic, documents, questions, stageRail } = input.workspace
  const planThreads = input.workspace.threads.filter((thread) => thread.docType === 'delivery')
  const deliverable = deliverableWaitingForIssue({ stage: epic.stage, documents, questions })
  if (deliverable === undefined || planThreads.some((thread) => thread.status === 'open')) {
    return undefined
  }
  return {
    working: { epicSlug: input.epicSlug },
    githubMilestone: epic.githubMilestone ?? epic.slug,
    briefing: {
      epicTitle: epic.title,
      planTitle: planTitleIn(documents) ?? epic.title,
      deliverable,
      rules: issueRulesOf(input.stageInstructionsDirectory),
      approvedArtefacts: approvedArtefactsBefore({ stage: epic.stage, stageRail, documents }),
      paths: input.paths,
      comments: planThreads.filter((thread) => isAbout(thread, deliverable)),
    },
  }
}

function deliverableWaitingForIssue(
  planning: Parameters<typeof PlanningProgress.fromSnapshots>[0],
): PlannedDeliverable | undefined {
  const progress = PlanningProgress.fromSnapshots(planning)
  const phase = progress.phase()
  return phase?.status === 'preparing' && phase.preparation === 'github-issues'
    ? progress.deliverablesWithoutIssue()[0]
    : undefined
}

function planTitleIn(documents: readonly PlanningDocumentSnapshot[]): string | undefined {
  const plan = documents.find((document) => document.docType === 'delivery')
  return plan === undefined ? undefined : DeliveryPlan.fromMarkdown(plan.markdown).title()
}

function headingOf(deliverable: PlannedDeliverable): string {
  return `${deliverable.code}: ${deliverable.title}`
}

function isAbout(thread: CommentThreadSnapshot, deliverable: PlannedDeliverable): boolean {
  return thread.anchor.headingPath.includes(headingOf(deliverable))
}

/** @riviere-role main */
export interface IssueToWrite {
  readonly pending: IssueWorkPending
  readonly commands: IssueWorkCommands
  readonly stageWriting: Pick<StageWriting, 'deliverableIssue'>
}

/**
 * Has the agent write the issue, opens it on GitHub and records its number beside the deliverable.
 * The person only sees the page, so whatever stops the issue becomes a comment on the delivery plan.
 * That's what the agent says is missing, or the reason GitHub gave.
 * @riviere-role main
 */
export async function writeIssue(input: IssueToWrite): Promise<string> {
  try {
    return await openIssue(input)
  } catch (error) {
    if (error instanceof GitHubCliUnavailableError) {
      return commentOnDeliverable(
        input,
        `I can't open the GitHub issue for ${input.pending.briefing.deliverable.code}, because GitHub isn't available:\n\n${error.reason}\n\nResolve this comment once that's fixed. I open the issue then.`,
      )
    }
    throw error
  }
}

/**
 * GitHub is asked for the milestone and the label first, so an agent never writes an issue that
 * GitHub can't take.
 */
async function openIssue(input: IssueToWrite): Promise<string> {
  const { briefing, githubMilestone, working } = input.pending
  const { gitHub, nowIso, recordDeliverableIssue } = input.commands
  const { code } = briefing.deliverable
  const label = `prd:${githubMilestone}`
  await gitHub.ensureMilestone(githubMilestone)
  await gitHub.ensureLabel({
    name: label,
    description: `Tasks for ${githubMilestone}`,
    color: LABEL_COLOR,
  })
  const answer = (await input.stageWriting.deliverableIssue(briefing)).trim()
  if (BLOCKED_ANSWER.test(answer)) {
    const reasons = answer.replace(BLOCKED_ANSWER, '').trim()
    return commentOnDeliverable(
      input,
      `I can't write the GitHub issue for ${code} yet:\n\n${reasons}\n\nAnswer here, or go back to an earlier stage and change its document. I write the issue once you resolve this comment.`,
    )
  }
  const milestoneLine = milestoneLineOf(briefing)
  const opened = await gitHub.ensureIssue({
    ...acceptedIssue({ deliverableCode: code, milestoneLine, answer }),
    identifyingLine: milestoneLine,
    milestoneTitle: githubMilestone,
    labels: [label],
  })
  await recordDeliverableIssue.execute({
    epicSlug: working.epicSlug,
    deliverableCode: code,
    issueNumber: opened.number,
    githubMilestone,
    nowIso,
  })
  return `opened issue #${String(opened.number)} for ${code} of ${working.epicSlug}`
}

async function commentOnDeliverable(input: IssueToWrite, body: string): Promise<string> {
  const { briefing, working } = input.pending
  const { code } = briefing.deliverable
  const heading = headingOf(briefing.deliverable)
  await input.commands.createCommentThread.execute({
    epicSlug: working.epicSlug,
    docType: 'delivery',
    author: 'agent',
    anchor: { quote: heading, prefix: '', suffix: '', headingPath: heading },
    body,
    nowIso: input.commands.nowIso,
  })
  return `commented on ${code} of ${working.epicSlug}`
}
