import {
  cliStageQuestionAnswering,
  stageQuestionCliOf,
  type StageQuestionCli,
} from './ai-cli-stage-question-answering'
import { modelStageWriting, type StageQuestionAnswering } from './model-stage-writing'
import { scriptedStageWriting } from './scripted-stage-writing'
import type { StageWriting } from './stage-writing'

export interface StageWritingSettings {
  readonly environment: Readonly<Record<string, string | undefined>>
  readonly cliAnswering: (cli: StageQuestionCli) => StageQuestionAnswering
}

/**
 * How the two adapters are chosen. A run that names an assistant in FACTORY_STAGE_QUESTION_CLI has
 * that assistant write a stage's questions and its delivery plan; every run that names none —
 * every test and every seeded frame — opens on the scripted stand-in, so neither needs a network, a
 * key or an assistant. Even a run with an assistant keeps the stand-in for a stage whose objectives
 * are not read from a stage file, which is task creation and planning complete: the two stages that
 * ask nothing and plan nothing.
 */
export function stageWritingOf(settings: StageWritingSettings): StageWriting {
  const configured = settings.environment['FACTORY_STAGE_QUESTION_CLI']
  const scripted = scriptedStageWriting()
  if (configured === undefined || configured === '') {
    return scripted
  }
  const written = modelStageWriting(settings.cliAnswering(stageQuestionCliOf(settings.environment)))
  return {
    openingQuestions: async (briefing) =>
      briefing.objectives === undefined
        ? scripted.openingQuestions(briefing)
        : written.openingQuestions(briefing),
    followUpQuestions: async (briefing) =>
      briefing.objectives === undefined
        ? scripted.followUpQuestions(briefing)
        : written.followUpQuestions(briefing),
    deliveryPlan: async (briefing) =>
      briefing.objectives === undefined
        ? scripted.deliveryPlan(briefing)
        : written.deliveryPlan(briefing),
  }
}

export const stageWritingFromEnvironment = (): StageWriting =>
  stageWritingOf({
    environment: process.env,
    cliAnswering: cliStageQuestionAnswering,
  })
