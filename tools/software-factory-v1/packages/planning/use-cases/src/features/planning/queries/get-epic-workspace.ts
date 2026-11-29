import type { EpicWorkspaceLoader } from '../data-access/planning/planning-query-loaders'
import type { EpicWorkspaceQueryModel } from './planning-query-models'

/** @riviere-role query-model-use-case-input */
export interface GetEpicWorkspaceInput {
  readonly epicSlug: string
}

/** @riviere-role query-model-use-case */
export class GetEpicWorkspace {
  constructor(private readonly loader: EpicWorkspaceLoader) {}

  execute(input: GetEpicWorkspaceInput): Promise<EpicWorkspaceQueryModel> {
    return this.loader.load(input.epicSlug)
  }
}
