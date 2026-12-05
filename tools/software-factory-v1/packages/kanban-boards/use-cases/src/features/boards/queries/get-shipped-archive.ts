import { ShippedArchiveView } from '@software-factory/kanban-boards-domain-model'
import type { ShippedArchive } from '@software-factory/kanban-boards-published-language'
import type { ShippedArchiveSourceReader } from './board-source-snapshot'

/** @riviere-role query-model-use-case-input */
export interface GetShippedArchiveInput {
  readonly limit?: number
}

/** @riviere-role query-model */
export interface ShippedArchiveQueryModel {
  readonly archive: ShippedArchive
}

/** @riviere-role query-model-use-case */
export class GetShippedArchive {
  constructor(private readonly source: ShippedArchiveSourceReader) {}

  async execute(input: GetShippedArchiveInput): Promise<ShippedArchiveQueryModel> {
    const snapshot = await this.source.loadShippedArchiveData()
    const archive = ShippedArchiveView.fromSources(snapshot).toSnapshot()
    return {
      archive: input.limit === undefined ? archive : { epics: archive.epics.slice(0, input.limit) },
    }
  }
}
