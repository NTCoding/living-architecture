import {
  PLANNING_STAGES,
  type ArchiveState,
  type EpicSnapshot,
  type PlanningStage,
} from '@software-factory/planning-published-language'
import { InvalidStageTransitionError } from './planning-errors'

function stageIndex(stage: PlanningStage): number {
  return PLANNING_STAGES.indexOf(stage)
}

function assertTransitionAllowed(
  current: PlanningStage,
  next: PlanningStage,
  archiveState: ArchiveState,
): void {
  if (archiveState === 'shipped') {
    throw new InvalidStageTransitionError('Cannot transition a shipped epic.')
  }
  if (current === next) {
    throw new InvalidStageTransitionError(`Epic is already at stage '${current}'.`)
  }
  const currentIdx = stageIndex(current)
  const nextIdx = stageIndex(next)
  if (nextIdx > currentIdx + 1) {
    throw new InvalidStageTransitionError(
      `Cannot skip planning stages from '${current}' directly to '${next}'.`,
    )
  }
}

function nextStageAfter(current: PlanningStage, archiveState: ArchiveState): PlanningStage {
  if (archiveState === 'shipped') {
    throw new InvalidStageTransitionError('Cannot advance a shipped epic.')
  }
  const currentIdx = stageIndex(current)
  const next = PLANNING_STAGES[currentIdx + 1]
  if (next === undefined) {
    throw new InvalidStageTransitionError(`Epic is already at final stage '${current}'.`)
  }
  return next
}

/** @riviere-role aggregate */
export class Epic {
  private constructor(private snapshot: EpicSnapshot) {}

  static createNew(input: {
    readonly slug: string
    readonly code: string
    readonly title: string
    readonly summary: string
    readonly nowIso: string
  }): Epic {
    return new Epic({
      slug: input.slug,
      code: input.code,
      title: input.title,
      summary: input.summary,
      stage: 'problem-definition',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: input.nowIso,
    })
  }

  static fromSnapshot(snapshot: EpicSnapshot): Epic {
    return new Epic(snapshot)
  }

  transitionTo(nextStage: PlanningStage, nowIso: string): void {
    assertTransitionAllowed(this.snapshot.stage, nextStage, this.snapshot.archiveState)
    this.snapshot = {
      ...this.snapshot,
      stage: nextStage,
      updatedAt: nowIso,
    }
  }

  approveCurrentStage(nowIso: string): PlanningStage {
    const nextStage = nextStageAfter(this.snapshot.stage, this.snapshot.archiveState)
    this.snapshot = {
      ...this.snapshot,
      stage: nextStage,
      updatedAt: nowIso,
    }
    return nextStage
  }

  ship(nowIso: string): void {
    if (this.snapshot.stage !== 'planning-complete') {
      throw new InvalidStageTransitionError(
        `Cannot ship epic '${this.snapshot.slug}' while in stage '${this.snapshot.stage}'.`,
      )
    }
    this.snapshot = {
      ...this.snapshot,
      archiveState: 'shipped',
      updatedAt: nowIso,
    }
  }

  toSnapshot(): EpicSnapshot {
    return this.snapshot
  }
}
