import {
  cliStageQuestionAnswering,
  stageQuestionCliOf,
  type StageQuestionCli,
} from './ai-cli-stage-question-answering'
import { modelStageWriting, type StageAnswering } from './model-stage-writing'
import { scriptedStageWriting } from './scripted-stage-writing'
import { repositoryPathsUnder, type RepositoryPaths } from './stage-draft-acceptance'
import { stageHasStageFile } from './stage-instructions'
import type { StageWriting } from './stage-writing'

export interface StageWritingSettings {
  readonly environment: Readonly<Record<string, string | undefined>>
  readonly cliAnswering: (cli: StageQuestionCli) => StageAnswering
  readonly repositoryPaths: RepositoryPaths
}

/**
 * How the two adapters are chosen. A run that names an assistant in FACTORY_STAGE_QUESTION_CLI has
 * that assistant write a stage's questions and its draft; every run that names none —
 * every test and every seeded frame — opens on the scripted stand-in, so neither needs a network, a
 * key or an assistant. Even a run with an assistant keeps the stand-in for the questions and the draft
 * of task creation and planning complete, because those two stages ask nothing and write no document. A
 * stage that has a stage file always goes to the assistant, even when its briefing carries no
 * objectives, so a stage that cannot be written fails with StageWithoutObjectives rather than quietly
 * writing the answers back.
 */
export function stageWritingOf(settings: StageWritingSettings): StageWriting {
  const configured = settings.environment['FACTORY_STAGE_QUESTION_CLI']
  const scripted = scriptedStageWriting()
  if (configured === undefined || configured === '') {
    return scripted
  }
  const written = modelStageWriting(
    settings.cliAnswering(stageQuestionCliOf(settings.environment)),
    settings.repositoryPaths,
  )
  return {
    openingQuestions: async (briefing) =>
      stageHasStageFile(briefing.stage)
        ? written.openingQuestions(briefing)
        : scripted.openingQuestions(briefing),
    followUpQuestions: async (briefing) =>
      stageHasStageFile(briefing.stage)
        ? written.followUpQuestions(briefing)
        : scripted.followUpQuestions(briefing),
    stageDraft: async (briefing) =>
      stageHasStageFile(briefing.stage)
        ? written.stageDraft(briefing)
        : scripted.stageDraft(briefing),
    deliverableIssue: written.deliverableIssue,
    commentReplies: (prompt) =>
      settings.cliAnswering(stageQuestionCliOf(settings.environment)).answerQuestions(prompt),
  }
}

export const stageWritingFromEnvironment = (): StageWriting =>
  stageWritingOf({
    environment: process.env,
    cliAnswering: cliStageQuestionAnswering,
    repositoryPaths: repositoryPathsUnder(process.cwd()),
  })
