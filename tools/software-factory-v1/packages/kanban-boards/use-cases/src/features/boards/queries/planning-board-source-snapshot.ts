import type { EpicSummary } from '@software-factory/planning-published-language'

/** @riviere-role query-model */
export interface PlanningBoardSourceSnapshot {
  readonly epics: readonly EpicSummary[]
}
