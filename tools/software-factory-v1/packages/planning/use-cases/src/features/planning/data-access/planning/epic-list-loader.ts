import { PlanningProgress } from '@software-factory/planning-domain-model'
import type { ArchiveState, EpicSummary } from '@software-factory/planning-published-language'
import type { EpicListQueryModel } from '../../queries/list-epics'
import type { PlanningStorageClient, StoredEpicRecord } from './planning-storage-client'

function toSummary(record: StoredEpicRecord): EpicSummary {
  const progress = PlanningProgress.fromSnapshots({
    stage: record.epic.stage,
    documents: record.documents,
    questions: record.questions,
  })
  const phase = progress.phase()
  return {
    slug: record.epic.slug,
    code: record.epic.code,
    title: record.epic.title,
    summary: record.epic.summary,
    stage: record.epic.stage,
    ...(phase === undefined ? {} : { phase }),
    archiveState: record.epic.archiveState,
    openThreadCount: record.threads.filter((thread) => thread.status === 'open').length,
    unreadAgentEditCount: record.agentEdits.filter((edit) => !edit.acknowledged).length,
    activeDocType: progress.activeDocumentType(),
    ...(record.epic.githubMilestone === undefined
      ? {}
      : { githubMilestone: record.epic.githubMilestone }),
    githubIssueNumbers: record.epic.githubIssueNumbers,
    updatedAt: record.epic.updatedAt,
  }
}

/** @riviere-role query-model-loader */
export class EpicListLoader {
  constructor(private readonly storage: PlanningStorageClient) {}

  async load(archiveState?: ArchiveState): Promise<EpicListQueryModel> {
    const records = await this.storage.listEpicRecords()
    const filtered =
      archiveState === undefined
        ? records
        : records.filter((record) => record.epic.archiveState === archiveState)
    return {
      epics: filtered.map((record) => toSummary(record)),
    }
  }
}
