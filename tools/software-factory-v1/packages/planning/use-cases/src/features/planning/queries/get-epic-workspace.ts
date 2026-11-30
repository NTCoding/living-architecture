import { buildPlanningStageRail } from '@software-factory/planning-domain-model'
import type {
  PlanningStage,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import type { EpicWorkspaceLoader } from '../data-access/planning/planning-query-loaders'
import type { EpicWorkspaceQueryModel } from './planning-query-models'

/** @riviere-role query-model-use-case-input */
export interface GetEpicWorkspaceInput {
  readonly epicSlug: string
}

function countUnansweredQuestions(
  questions: readonly PlanningStageQuestions[],
  stage: PlanningStage,
): number {
  const stageQuestions = questions.find((candidate) => candidate.stage === stage)
  if (stageQuestions === undefined) {
    return 0
  }
  return stageQuestions.questions.filter((question) => question.answer === undefined).length
}

/** @riviere-role query-model-use-case */
export class GetEpicWorkspace {
  constructor(private readonly loader: EpicWorkspaceLoader) {}

  async execute(input: GetEpicWorkspaceInput): Promise<EpicWorkspaceQueryModel> {
    const loaded = await this.loader.load(input.epicSlug)
    return {
      epic: loaded.epic,
      stageRail: buildPlanningStageRail({
        stage: loaded.epic.stage,
        documentStatuses: Object.fromEntries(
          loaded.documents.map((document) => [document.docType, document.status]),
        ),
        unansweredQuestionCount: countUnansweredQuestions(loaded.questions, loaded.epic.stage),
      }),
      documents: loaded.documents,
      threads: loaded.threads,
      agentEdits: loaded.agentEdits,
      questions: loaded.questions,
    }
  }
}
