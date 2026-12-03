import type {
  AgentFirstAttempt,
  AnsweredPlanningQuestion,
  PlanningDocumentType,
  PlanningQuestion,
  PlanningStage,
} from '@software-factory/planning-published-language'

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
  readonly epicTitle: string
  readonly epicSummary: string
}

export interface StageQuestionBriefing extends StageContext {
  readonly firstAttempt: AgentFirstAttempt | undefined
}

export interface StageFollowUpBriefing extends StageContext {
  readonly answeredQuestions: readonly AnsweredPlanningQuestion[]
}

export interface StageDeliveryPlanBriefing extends StageContext {
  readonly answeredQuestions: readonly AnsweredPlanningQuestion[]
}

/**
 * The agent thinking about one stage. A stage does not open on questions a script decided before
 * the epic existed: it opens on the questions the agent writes for this run, from the stage's
 * objectives, the artefacts approved before it and its own first attempt. Its second round comes
 * from the same place, read off the answers the person just sent, and so does the delivery plan,
 * which is written from those answers rather than assembled by position or by question id.
 */
export interface StageWriting {
  readonly openingQuestions: (
    briefing: StageQuestionBriefing,
  ) => Promise<readonly PlanningQuestion[]>
  readonly followUpQuestions: (
    briefing: StageFollowUpBriefing,
  ) => Promise<readonly PlanningQuestion[]>
  readonly deliveryPlan: (briefing: StageDeliveryPlanBriefing) => Promise<string>
}
