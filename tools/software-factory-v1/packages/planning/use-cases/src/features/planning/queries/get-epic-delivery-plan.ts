import { DeliveryPlan } from '@software-factory/planning-domain-model'
import type { PlannedMilestone } from '@software-factory/planning-published-language'
import type { EpicWorkspaceLoader } from '../data-access/planning/epic-workspace-loader'

/** @riviere-role query-model-use-case-input */
export interface GetEpicDeliveryPlanInput {
  readonly epicSlug: string
}

/** @riviere-role query-model */
export interface EpicDeliveryPlanQueryModel {
  readonly epicSlug: string
  readonly githubMilestone?: string | undefined
  readonly githubIssueNumbers: readonly number[]
  /** The milestones of the delivery plan, or nothing when the epic has no plan yet. */
  readonly plannedMilestones?: readonly PlannedMilestone[] | undefined
}

/** @riviere-role query-model-use-case */
export class GetEpicDeliveryPlan {
  constructor(private readonly loader: EpicWorkspaceLoader) {}

  async execute(input: GetEpicDeliveryPlanInput): Promise<EpicDeliveryPlanQueryModel> {
    const { epic, documents } = await this.loader.load(input.epicSlug)
    const plan = documents.find((document) => document.docType === 'delivery')
    return {
      epicSlug: epic.slug,
      githubIssueNumbers: epic.githubIssueNumbers,
      ...(epic.githubMilestone === undefined ? {} : { githubMilestone: epic.githubMilestone }),
      ...(plan === undefined
        ? {}
        : { plannedMilestones: DeliveryPlan.fromMarkdown(plan.markdown).milestones() }),
    }
  }
}
