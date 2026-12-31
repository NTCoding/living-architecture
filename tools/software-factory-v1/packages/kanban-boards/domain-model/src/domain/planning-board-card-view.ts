import type { PlanningBoardCard } from '@software-factory/kanban-boards-published-language'
import type { EpicSummary, PlanningStage } from '@software-factory/planning-published-language'

/** @riviere-role value-object */
export class PlanningBoardCardView {
  declare private readonly brand: 'PlanningBoardCardView'

  private constructor(private readonly epic: EpicSummary) {}

  static fromEpic(epic: EpicSummary): PlanningBoardCardView {
    return new PlanningBoardCardView(epic)
  }

  isInOneOf(stages: readonly PlanningStage[]): boolean {
    return stages.includes(this.epic.stage)
  }

  toSnapshot(): PlanningBoardCard {
    return {
      slug: this.epic.slug,
      code: this.epic.code,
      title: this.epic.title,
      summary: this.epic.summary,
      stage: this.epic.stage,
      openThreadCount: this.epic.openThreadCount,
      unreadAgentEditCount: this.epic.unreadAgentEditCount,
      updatedAt: this.epic.updatedAt,
    }
  }
}
