import type { EpicSnapshot, PlanningStage } from '@software-factory/planning-published-language'
import { Fragment, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { Button, GlassPanel, StatusSignal } from '../../design-system/primitives'

const STAGE_LABEL: Readonly<Record<PlanningStage, string>> = {
  'problem-definition': 'STAGE 1/10 · PROBLEM',
  'solution-exploration': 'STAGE 2/10 · EXPLORATION',
  'prd-drafting': 'STAGE 3/10 · PRD DRAFT',
  'prd-approval': 'STAGE 4/10 · PRD APPROVAL',
  'architecture-drafting': 'STAGE 5/10 · ARCH DRAFT',
  'architecture-approval': 'STAGE 6/10 · ARCH APPROVAL',
  dogfooding: 'STAGE 7/10 · DOGFOODING',
  'delivery-planning': 'STAGE 8/10 · DELIVERY',
  'task-creation': 'STAGE 9/10 · TASKS',
  'planning-complete': 'STAGE 10/10 · COMPLETE',
}

function resolveStageButtonLabel(stage: PlanningStage): string {
  if (stage === 'prd-drafting' || stage === 'prd-approval') {
    return 'Approve PRD'
  }
  if (stage === 'architecture-drafting' || stage === 'architecture-approval') {
    return 'Approve Architecture'
  }
  if (stage === 'planning-complete') {
    return 'Mark Shipped'
  }
  return 'Advance Stage'
}

/** @riviere-role ui-component */
export interface EpicWorkspaceHeaderProps {
  readonly epic: EpicSnapshot
  readonly unreadNoticeCount: number
  readonly actionBusy: boolean
  readonly onTransitionStage: () => Promise<void>
}

/** @riviere-role ui-component */
export function EpicWorkspaceHeader({
  epic,
  unreadNoticeCount,
  actionBusy,
  onTransitionStage,
}: Readonly<EpicWorkspaceHeaderProps>): ReactElement {
  return (
    <GlassPanel elevated padding="md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 font-[var(--cad-font-mono)] text-[10px] text-[var(--cad-ink-3)]">
            <Link to="/" className="text-[var(--cad-blue)] no-underline hover:underline">
              ALL EPICS
            </Link>
            <span>/</span>
            <Link to="/planning" className="text-[var(--cad-blue)] no-underline hover:underline">
              PLANNING
            </Link>
            <span>/</span>
            <span className="font-semibold text-[var(--cad-ink)]">{epic.code}</span>
          </div>
          <h1 className="font-[var(--cad-font-head)] text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
            {epic.title}
          </h1>
          <p className="text-[12.5px] text-[var(--cad-ink-2)]">{epic.summary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusSignal
            label={epic.archiveState === 'shipped' ? 'SHIPPED' : STAGE_LABEL[epic.stage]}
            tone={epic.archiveState === 'shipped' ? 'teal' : 'cobalt'}
          />
          {unreadNoticeCount > 0 ? (
            <StatusSignal label={`${String(unreadNoticeCount)} AGENT EDITS`} tone="teal" />
          ) : (
            <Fragment />
          )}
          {epic.archiveState === 'active' ? (
            <Button
              type="button"
              variant="primary"
              disabled={actionBusy}
              onClick={() => {
                void onTransitionStage()
              }}
            >
              {resolveStageButtonLabel(epic.stage)}
            </Button>
          ) : (
            <Fragment />
          )}
        </div>
      </div>
    </GlassPanel>
  )
}
