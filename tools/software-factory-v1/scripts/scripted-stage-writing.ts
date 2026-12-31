import type { PlanningQuestion, PlanningStage } from '@software-factory/planning-published-language'
import { draftMarkdown } from './draft-markdown'
import { stageQuestionScript } from './mock-agent-question-scripts'
import { scriptedIssue } from './scripted-issue'
import { followUpQuestions } from './stand-in-follow-up-questions'
import type { StageDraftBriefing, StageFollowUpBriefing, StageWriting } from './stage-writing'

export class StageThatAsksNothing extends Error {
  constructor(stage: PlanningStage) {
    super(`The stage ${stage} opens on no questions, so the agent has nothing to ask.`)
    this.name = 'StageThatAsksNothing'
  }
}

/**
 * The stand-in the sandbox has always used: the opening round is written down in the stage's
 * script, so a seeded frame, a test and a run without a model all open on the same four questions
 * and need neither a network nor a key. Its follow-ups come from the same script, which quotes the
 * answers by the ids it wrote itself, and its draft is the script reading those ids back — so
 * everything the stand-in writes stays consistent with the script it wrote itself.
 */
export function scriptedStageWriting(): StageWriting {
  return {
    openingQuestions: async (briefing) => scriptedOpeningQuestions(briefing.stage),
    followUpQuestions: async (briefing) => scriptedFollowUpQuestions(briefing),
    stageDraft: async (briefing) => scriptedStageDraft(briefing),
    deliverableIssue: async (briefing) => scriptedIssue(briefing),
  }
}

function scriptedOpeningQuestions(stage: PlanningStage): readonly PlanningQuestion[] {
  const script = stageQuestionScript(stage)
  if (!script.asks) {
    throw new StageThatAsksNothing(stage)
  }
  return script.opening
}

function scriptedFollowUpQuestions(briefing: StageFollowUpBriefing): readonly PlanningQuestion[] {
  return followUpQuestions({
    stage: briefing.stage,
    questions: briefing.answeredQuestions,
  })
}

function scriptedStageDraft(briefing: StageDraftBriefing): string {
  return draftMarkdown({
    stage: briefing.stage,
    title: briefing.epicTitle,
    questions: briefing.answeredQuestions,
  })
}
