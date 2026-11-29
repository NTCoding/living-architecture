import type { PlanningDocumentType } from '@software-factory/planning-published-language'
import type { PlanningDocumentLoader } from '../data-access/planning/planning-query-loaders'
import type { PlanningDocumentQueryModel } from './planning-query-models'

/** @riviere-role query-model-use-case-input */
export interface ReadPlanningDocumentInput {
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
}

/** @riviere-role query-model-use-case */
export class ReadPlanningDocument {
  constructor(private readonly loader: PlanningDocumentLoader) {}

  execute(input: ReadPlanningDocumentInput): Promise<PlanningDocumentQueryModel> {
    return this.loader.load(input.epicSlug, input.docType)
  }
}
