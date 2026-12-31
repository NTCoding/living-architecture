import { ShippedArchiveView } from '@software-factory/kanban-boards-domain-model'
import type { ShippedArchive } from '@software-factory/kanban-boards-published-language'
import type { BoardSourceLoader } from '../data-access/boards/board-source-loader'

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
  constructor(private readonly loader: BoardSourceLoader) {}

  async execute(input: GetShippedArchiveInput): Promise<ShippedArchiveQueryModel> {
    const snapshot = await this.loader.loadShippedArchive()
    const archive = ShippedArchiveView.fromSources(snapshot)
    return {
      archive: (input.limit === undefined ? archive : archive.limitedTo(input.limit)).toSnapshot(),
    }
  }
}
