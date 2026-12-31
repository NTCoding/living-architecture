import type {
  AgentFirstAttempt,
  AnsweredPlanningQuestion,
  CommentThreadSnapshot,
  PlannedDeliverable,
  PlanningDocumentType,
  PlanningQuestion,
  PlanningStage,
} from '@software-factory/planning-published-language'
import type { PlanningPath } from './planning-paths'

export interface ApprovedArtefact {
  readonly documentType: PlanningDocumentType
  readonly markdown: string
}

/**
 * What the agent knows about the stage it is working on, whatever it is writing: the stage, the
 * instruction its work has to satisfy, the documents approved before it and the epic as the person
 * wrote it.
 */
export interface StageContext {
  readonly stage: PlanningStage
  readonly objectives: string | undefined
  readonly approvalChecks: string | undefined
  readonly approvedArtefacts: readonly ApprovedArtefact[]
  readonly paths: readonly PlanningPath[]
  readonly epicTitle: string
  readonly epicSummary: string
}

export interface StageQuestionBriefing extends StageContext {
  readonly firstAttempt: AgentFirstAttempt | undefined
}

export interface StageFollowUpBriefing extends StageContext {
  readonly answeredQuestions: readonly AnsweredPlanningQuestion[]
}

export interface StageDraftBriefing extends StageContext {
  readonly answeredQuestions: readonly AnsweredPlanningQuestion[]
}

/** What the agent writes the GitHub issue of one deliverable from. */
export interface IssueBriefing {
  readonly epicTitle: string
  readonly planTitle: string
  readonly deliverable: PlannedDeliverable
  readonly rules: string
  readonly approvedArtefacts: readonly ApprovedArtefact[]
  readonly paths: readonly PlanningPath[]
  readonly comments: readonly CommentThreadSnapshot[]
}

/**
 * The agent thinking about one stage. A stage does not open on questions a script decided before
 * the epic existed: it opens on the questions the agent writes for this run, from the stage's
 * objectives, the artefacts approved before it and its own first attempt. Its second round comes
 * from the same place, read off the answers the person just sent, and so does the stage's draft,
 * which the agent writes from those answers rather than rearranging them under headings.
 */
export interface StageWriting {
  readonly openingQuestions: (
    briefing: StageQuestionBriefing,
  ) => Promise<readonly PlanningQuestion[]>
  readonly followUpQuestions: (
    briefing: StageFollowUpBriefing,
  ) => Promise<readonly PlanningQuestion[]>
  readonly stageDraft: (briefing: StageDraftBriefing) => Promise<string>
  readonly deliverableIssue: (briefing: IssueBriefing) => Promise<string>
  /** The replies to a prompt about comments. The stand-in has none, because a script can't read. */
  readonly commentReplies?: (prompt: string) => Promise<unknown>
}
