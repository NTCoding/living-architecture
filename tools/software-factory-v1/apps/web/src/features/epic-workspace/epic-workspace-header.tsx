import type { EpicSnapshot, PlanningStage } from '@software-factory/planning-published-language'
import type { ReactElement } from 'react'
import { Button, StatusSignal } from '../../design-system/primitives'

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
export interface EpicSwitcherItem {
  readonly slug: string
  readonly code: string
  readonly title: string
}

/** @riviere-role ui-component */
export interface EpicWorkspaceHeaderProps {
  readonly epic: EpicSnapshot
  readonly epics: readonly EpicSwitcherItem[]
  readonly actionBusy: boolean
  readonly onSwitchEpic: (slug: string) => void
  readonly onTransitionStage: () => Promise<void>
}

/** @riviere-role ui-component */
export function EpicWorkspaceHeader({
  epic,
  epics,
  actionBusy,
  onSwitchEpic,
  onTransitionStage,
}: Readonly<EpicWorkspaceHeaderProps>): ReactElement {
  const switcherItems = epics.some((item) => item.slug === epic.slug)
    ? epics
    : [{ slug: epic.slug, code: epic.code, title: epic.title }, ...epics]

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--cad-navy)]">
          {epic.code}
        </span>
        <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
          {epic.title}
        </h1>
        <select
          aria-label="Switch epic"
          value={epic.slug}
          onChange={(event) => {
            onSwitchEpic(event.target.value)
          }}
          className="h-[28px] max-w-[220px] cursor-pointer rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 font-mono text-[11px] text-[var(--cad-ink-2)] outline-none focus:border-[var(--cad-blue)]"
        >
          {switcherItems.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.code} · {item.title}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2">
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
          <StatusSignal label="SHIPPED" tone="teal" />
        )}
      </div>
    </div>
  )
}
