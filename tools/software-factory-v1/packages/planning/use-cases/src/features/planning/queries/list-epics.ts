import type { ArchiveState, EpicSummary } from '@software-factory/planning-published-language'
import type { EpicListLoader } from '../data-access/planning/epic-list-loader'

/** @riviere-role query-model-use-case-input */
export interface ListEpicsInput {
  readonly archiveState?: ArchiveState
}

/** @riviere-role query-model */
export interface EpicListQueryModel {
  readonly epics: readonly EpicSummary[]
}

/** @riviere-role query-model-use-case */
export class ListEpics {
  constructor(private readonly loader: EpicListLoader) {}

  execute(input: ListEpicsInput): Promise<EpicListQueryModel> {
    return this.loader.load(input.archiveState)
  }
}
