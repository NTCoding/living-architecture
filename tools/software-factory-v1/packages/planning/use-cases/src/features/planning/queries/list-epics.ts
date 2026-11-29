import type { PlanningStorePort } from '@software-factory/planning-domain-model'
import type {
  ArchiveState,
  EpicSummary,
  PlanningDocumentType,
  PlanningStage,
} from '@software-factory/planning-published-language'

/** @riviere-role query-model-use-case-input */
export interface ListEpicsInput {
  readonly archiveState?: ArchiveState
}

/** @riviere-role query-model */
export interface EpicListQueryModel {
  readonly epics: readonly EpicSummary[]
}

const ACTIVE_DOC_BY_STAGE: Readonly<Record<PlanningStage, PlanningDocumentType>> = {
  'problem-definition': 'problem-definition',
  'solution-exploration': 'solution-exploration',
  'prd-drafting': 'prd',
  'prd-approval': 'prd',
  'architecture-drafting': 'architecture',
  'architecture-approval': 'architecture',
  dogfooding: 'dogfooding',
  'delivery-planning': 'delivery',
  'task-creation': 'delivery',
  'planning-complete': 'delivery',
}

/** @riviere-role query-model-use-case */
export class ListEpics {
  constructor(private readonly store: PlanningStorePort) {}

  async execute(input: ListEpicsInput): Promise<EpicListQueryModel> {
    const allEpics = await this.store.listEpics()
    const filtered =
      input.archiveState === undefined
        ? allEpics
        : allEpics.filter((epic) => epic.archiveState === input.archiveState)
    const epics = await Promise.all(
      filtered.map(async (epic) => {
        const [threads, edits] = await Promise.all([
          this.store.listThreads(epic.slug),
          this.store.listAgentEdits(epic.slug),
        ])
        return {
          slug: epic.slug,
          code: epic.code,
          title: epic.title,
          summary: epic.summary,
          stage: epic.stage,
          archiveState: epic.archiveState,
          openThreadCount: threads.filter((thread) => thread.status === 'open').length,
          unreadAgentEditCount: edits.filter((edit) => !edit.acknowledged).length,
          activeDocType: ACTIVE_DOC_BY_STAGE[epic.stage],
          ...(epic.githubMilestone === undefined ? {} : { githubMilestone: epic.githubMilestone }),
          githubIssueNumbers: epic.githubIssueNumbers,
          updatedAt: epic.updatedAt,
        }
      }),
    )
    return { epics }
  }
}
