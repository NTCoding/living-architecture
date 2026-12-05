import type { ArchiveState } from '@software-factory/planning-published-language'
import type { EpicListLoader } from '../data-access/planning/planning-query-loaders'
import type { EpicListQueryModel } from './planning-query-models'

/** @riviere-role query-model-use-case-input */
export interface ListEpicsInput {
  readonly archiveState?: ArchiveState
}

/** @riviere-role query-model-use-case */
export class ListEpics {
  constructor(private readonly loader: EpicListLoader) {}

  execute(input: ListEpicsInput): Promise<EpicListQueryModel> {
    return this.loader.load(input.archiveState)
  }
}
