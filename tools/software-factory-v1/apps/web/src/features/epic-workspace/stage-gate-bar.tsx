import type { PlanningStageRailRow } from '@software-factory/planning-published-language'
import { StatusSignal } from '../../design-system/primitives'
import type { ReactElement } from 'react'
import type { DocumentSaveState } from './planning-doc-editor'
import { planningDocumentFileName } from './planning-document-labels'
import { ReturnToStageControl } from './return-to-stage-control'
import { stagePhaseLabel } from './stage-phase-label'

function stageLabel(row: PlanningStageRailRow, stageCount: number): string {
  const step = `STAGE ${String(row.ordinal)} OF ${String(stageCount)} · ${row.label.toUpperCase()}`
  const phaseLabel = stagePhaseLabel(row)
  return phaseLabel === undefined ? step : `${step} · ${phaseLabel}`
}

function showsDraftingPhase(row: PlanningStageRailRow): boolean {
  return row.state === 'current' && row.phase?.status === 'drafting'
}

/**
 * The reason an approval cannot be pressed belongs in the title of its button.
 * A permanent complaint line would tell every reader about a block that only the approver meets.
 */
function describeApproveBlocker(input: {
  readonly openCommentCount: number
  readonly busy: boolean
  readonly saveState: DocumentSaveState
}): string | undefined {
  const { openCommentCount, busy, saveState } = input
  if (openCommentCount > 0) {
    const comments =
      openCommentCount === 1 ? 'open comment' : `${String(openCommentCount)} open comments`
    return `Resolve the ${comments} before you approve this draft.`
  }
  if (saveState === 'conflict') {
    return 'Your edits are not saved, because somebody else changed this document. Reload the latest version first.'
  }
  if (saveState !== 'saved') {
    return 'Your edits are still being saved.'
  }
  if (busy) {
    return 'The epic is already moving to another stage.'
  }
  return undefined
}

function ApproveControl({
  blockedReason,
  onApprove,
}: Readonly<{
  readonly blockedReason: string | undefined
  readonly onApprove: () => void
}>): ReactElement {
  const blocked = blockedReason !== undefined
  return (
    <button
      type="button"
      disabled={blocked}
      title={blockedReason}
      onClick={onApprove}
      className={`rounded-cad px-2.5 py-1 font-mono text-[10.5px] font-semibold tracking-wider uppercase ${
        blocked
          ? 'cursor-not-allowed bg-[var(--cad-line)] text-[var(--cad-ink-2)]'
          : 'cursor-pointer bg-[var(--cad-navy)] text-white hover:bg-[var(--cad-blue)]'
      }`}
    >
      APPROVE
    </button>
  )
}

/** @riviere-role ui-component */
export interface StageGateBarProps {
  readonly row: PlanningStageRailRow
  readonly stageCount: number
  readonly openCommentCount: number
  readonly busy: boolean
  readonly saveState: DocumentSaveState
  readonly errorMessage: string | undefined
  readonly shipped: boolean
  readonly onApprove: () => void
  readonly onReturn: () => void
}

/** @riviere-role ui-component */
export function StageGateBar({
  row,
  stageCount,
  openCommentCount,
  busy,
  saveState,
  errorMessage,
  shipped,
  onApprove,
  onReturn,
}: Readonly<StageGateBarProps>): ReactElement {
  const fileName =
    row.documentType === undefined ? undefined : planningDocumentFileName(row.documentType)

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <StatusSignal label={stageLabel(row, stageCount)} tone="amber" />
      </div>

      <div className="flex min-w-0 items-center gap-3">
        {fileName === undefined ? null : (
          <span className="truncate font-mono text-[10.5px] text-[var(--cad-ink-2)]">
            {fileName}
          </span>
        )}
        {showsDraftingPhase(row) ? (
          <ApproveControl
            blockedReason={describeApproveBlocker({ openCommentCount, busy, saveState })}
            onApprove={onApprove}
          />
        ) : null}
        {row.state === 'complete' && !shipped ? (
          <ReturnToStageControl stageLabel={row.label} busy={busy} onReturn={onReturn} />
        ) : null}
      </div>

      {errorMessage === undefined ? null : (
        <p className="m-0 w-full text-[11px] text-[var(--cad-crimson-ink)]">{errorMessage}</p>
      )}
    </div>
  )
}
