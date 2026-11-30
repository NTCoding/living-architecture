import type {
  PlanningDocumentType,
  PlanningStage,
  PlanningStageRailRow,
  PlanningStageWait,
} from '@software-factory/planning-published-language'
import { Button, StatusSignal } from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import type { ReactElement } from 'react'

const DOCUMENT_LABELS: Readonly<Record<PlanningDocumentType, string>> = {
  'problem-definition': 'problem definition',
  'solution-exploration': 'solution exploration',
  prd: 'PRD',
  architecture: 'architecture',
  dogfooding: 'dogfooding plan',
  delivery: 'delivery plan',
}

function describeWaiting(wait: PlanningStageWait, row: PlanningStageRailRow): string {
  switch (wait.status) {
    case 'nothing':
      return row.state === 'current' ? 'The agent is working. Nothing is needed from you.' : ''
    case 'artefact-missing':
      return `The ${DOCUMENT_LABELS[wait.documentType]} is not written yet.`
    case 'answers':
      return `The agent is drafting the ${DOCUMENT_LABELS[wait.documentType]} and needs your answers.`
    case 'review':
      return `The agent has finished the ${DOCUMENT_LABELS[wait.documentType]}. Read it and comment.`
    case 'approval':
      return `Waiting for you to approve the ${DOCUMENT_LABELS[wait.documentType]}.`
  }
}

function approveLabel(documentType: PlanningDocumentType | undefined): string {
  if (documentType === 'architecture') {
    return 'Approve Architecture'
  }
  if (documentType === 'delivery') {
    return 'Approve Delivery Plan'
  }
  return 'Approve PRD'
}

function resolveGateTone(row: PlanningStageRailRow): SignalTone {
  if (row.state !== 'current') {
    return 'neutral'
  }
  return row.waiting.status === 'approval' ? 'amber' : 'cobalt'
}

/** @riviere-role ui-component */
export interface StageGateBarProps {
  readonly row: PlanningStageRailRow
  readonly nextStageLabel: string | undefined
  readonly openCommentCount: number
  readonly busy: boolean
  readonly onApprove: () => void
  readonly onReturn: (target: PlanningStage) => void
}

/** @riviere-role ui-component */
function describeThen(row: PlanningStageRailRow, nextStageLabel: string | undefined): string {
  if (row.state !== 'current') {
    return 'Nothing happens until this stage comes round.'
  }
  if (nextStageLabel === undefined) {
    return 'The epic leaves planning and implementation runs per issue.'
  }
  if (row.waiting.status === 'approval') {
    return `The epic moves to ${nextStageLabel}.`
  }
  return `It finishes the ${row.label.toLowerCase()} and asks you to review it.`
}

/** @riviere-role ui-component */
export function StageGateBar({
  row,
  nextStageLabel,
  openCommentCount,
  busy,
  onApprove,
  onReturn,
}: Readonly<StageGateBarProps>): ReactElement {
  const waiting = describeWaiting(row.waiting, row)
  const isApprovalStage = row.state === 'current' && row.waiting.status === 'approval'
  const canApprove = isApprovalStage && openCommentCount === 0
  const gateTone = resolveGateTone(row)
  const then = describeThen(row, nextStageLabel)

  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3 py-2">
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-2">
          <StatusSignal
            label={`STAGE ${String(row.ordinal)} OF 10 · ${row.label.toUpperCase()}`}
            tone={gateTone}
          />
          {row.state === 'locked' ? <StatusSignal label="LOCKED" tone="neutral" /> : null}
        </div>
        <p className="m-0 text-[12px] text-[var(--cad-ink-2)]">
          {waiting.length > 0 ? waiting : row.agentWork}
        </p>
        {isApprovalStage && openCommentCount > 0 ? (
          <p className="m-0 text-[11.5px] text-[var(--cad-amber)]">
            {`${String(openCommentCount)} open comment${openCommentCount === 1 ? '' : 's'} must be resolved before this stage can be approved.`}
          </p>
        ) : null}
      </div>

      <div className="grid min-w-[520px] flex-1 grid-cols-3 gap-2">
        <div className="rounded-cad bg-[var(--cad-blue)]/6 px-2 py-1.5">
          <div className="font-mono text-[9px] tracking-wider text-[var(--cad-blue)] uppercase">
            The agent does this
          </div>
          <div className="mt-0.5 text-[11.5px] text-[var(--cad-ink)]">{row.agentWork}</div>
        </div>
        <div className="rounded-cad bg-[var(--cad-amber)]/8 px-2 py-1.5">
          <div className="font-mono text-[9px] tracking-wider text-[var(--cad-amber)] uppercase">
            You do this
          </div>
          <div className="mt-0.5 text-[11.5px] text-[var(--cad-ink)]">
            {waiting.length > 0 ? waiting : 'Nothing while the agent works.'}
          </div>
        </div>
        <div className="rounded-cad bg-[var(--cad-paper)] px-2 py-1.5">
          <div className="font-mono text-[9px] tracking-wider text-[var(--cad-ink-3)] uppercase">
            Then this happens
          </div>
          <div className="mt-0.5 text-[11.5px] text-[var(--cad-ink-2)]">{then}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {row.returnsTo.map((target) => (
          <Button
            key={target}
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => {
              onReturn(target)
            }}
          >
            {`Send back to ${target.replaceAll('-', ' ')}`}
          </Button>
        ))}
        {isApprovalStage ? (
          <Button
            variant="primary"
            size="sm"
            disabled={busy || !canApprove}
            onClick={() => {
              onApprove()
            }}
          >
            {approveLabel(row.documentType)}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
