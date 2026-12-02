import type {
  PlanningStagePhase,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { NotifyAgentButton, StatusSignal, WorkingIndicator } from '../../design-system/primitives'
import type { ReactElement } from 'react'
import { resolveAgentPreparing } from './agent-preparing'
import { planningDocumentFileName } from './planning-document-labels'

const PHASE_LABELS: Readonly<Record<PlanningStagePhase['status'], string>> = {
  preparing: 'PREPARING',
  drafting: 'DRAFTING',
}

function stageLabel(row: PlanningStageRailRow, stageCount: number): string {
  const step = `STAGE ${String(row.ordinal)} OF ${String(stageCount)} · ${row.label.toUpperCase()}`
  if (row.phase === undefined) {
    return step
  }
  return `${step} · ${PHASE_LABELS[row.phase.status]}`
}

function showsDraftingPhase(row: PlanningStageRailRow): boolean {
  return row.state === 'current' && row.phase?.status === 'drafting'
}

function showsWorkingIndicator(row: PlanningStageRailRow, permitted: boolean): boolean {
  return permitted && resolveAgentPreparing(row) !== undefined
}

/**
 * Approval is the bar's only action, so the reason it cannot be pressed belongs in its title.
 * A permanent complaint line would tell every reader about a block that only the approver meets.
 */
function describeApproveBlocker(openCommentCount: number, busy: boolean): string | undefined {
  if (openCommentCount > 0) {
    return `${String(openCommentCount)} open comment${openCommentCount === 1 ? '' : 's'} must be resolved before this draft can be approved.`
  }
  if (busy) {
    return 'A stage transition is already running.'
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
  readonly showWorkingIndicator: boolean
  readonly agentHasRead: boolean
  readonly errorMessage: string | undefined
  readonly onApprove: () => void
  readonly onNotifyAgent: () => void
}

/** @riviere-role ui-component */
export function StageGateBar({
  row,
  stageCount,
  openCommentCount,
  busy,
  showWorkingIndicator,
  agentHasRead,
  errorMessage,
  onApprove,
  onNotifyAgent,
}: Readonly<StageGateBarProps>): ReactElement {
  const fileName =
    row.documentType === undefined ? undefined : planningDocumentFileName(row.documentType)

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        {/* One colour for the stage label on every stage and every epic. The mockup draws it amber
            whether the stage is locked, preparing, drafting or waiting for approval. */}
        <StatusSignal label={stageLabel(row, stageCount)} tone="amber" />
        {showsWorkingIndicator(row, showWorkingIndicator) ? (
          <WorkingIndicator label="THE AGENT IS WORKING" />
        ) : null}
      </div>

      <div className="flex min-w-0 items-center gap-3">
        {fileName === undefined ? null : (
          <>
            <span className="truncate font-mono text-[10.5px] text-[var(--cad-ink-2)]">
              {fileName}
            </span>
            <NotifyAgentButton
              state={agentHasRead ? 'read' : 'waiting'}
              onNotify={onNotifyAgent}
            />
          </>
        )}
        {showsDraftingPhase(row) ? (
          <ApproveControl
            blockedReason={describeApproveBlocker(openCommentCount, busy)}
            onApprove={onApprove}
          />
        ) : null}
      </div>

      {errorMessage === undefined ? null : (
        <p className="m-0 w-full text-[11px] text-[var(--cad-crimson-ink)]">{errorMessage}</p>
      )}
    </div>
  )
}
