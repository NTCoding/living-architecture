import {
  PLANNING_DOCUMENT_NAMES,
  type PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import type { ReactElement } from 'react'
import { Button, counted, StatusSignal } from '../../design-system/primitives'
import type { DocumentSaveState } from './planning-doc-editor'
import { ConfirmedActionButton } from './confirmed-action-button'
import { stageSignal, type StageCircumstances } from './stage-phase-label'

/** @riviere-role ui-component */
export interface StageGateBarProps extends StageCircumstances {
  readonly row: PlanningStageRailRow
  readonly openCommentCount: number
  readonly busy: boolean
  readonly saveState: DocumentSaveState
  readonly shipped: boolean
  /** Undefined while the comments are beside the document already. */
  readonly onShowComments: (() => void) | undefined
  readonly onApprove: () => void
  readonly onReturn: () => void
}

function isReadyForReview(row: PlanningStageRailRow): boolean {
  return row.state === 'current' && row.phase?.status === 'drafting'
}

/** Why the draft can't be approved now. */
function approvalBlocker(input: {
  readonly openCommentCount: number
  readonly saveState: DocumentSaveState
}): string | undefined {
  if (input.openCommentCount > 0) {
    const pronoun = input.openCommentCount === 1 ? 'it' : 'them'
    return `There ${input.openCommentCount === 1 ? 'is' : 'are'} ${counted(input.openCommentCount, 'open comment')}. Resolve ${pronoun} before you approve.`
  }
  if (input.saveState === 'conflict') {
    return 'This document changed while you were editing it. Load the latest version first.'
  }
  return input.saveState === 'saved' ? undefined : 'Your edits are still being saved.'
}

function nextStepFor(row: PlanningStageRailRow, { hasResult }: StageCircumstances): string {
  if (isReadyForReview(row)) {
    return row.documentType === undefined
      ? 'Check the tickets, then approve them.'
      : `Read the ${PLANNING_DOCUMENT_NAMES[row.documentType]}, then approve it.`
  }
  if (row.state === 'complete') {
    return row.documentType === undefined
      ? 'Every ticket is on GitHub.'
      : 'You can still read and change it.'
  }
  if (row.state === 'locked') {
    return hasResult
      ? 'Approve the stages before it first.'
      : 'It starts when you approve the stages before it.'
  }
  if (row.phase?.status === 'preparing' && row.phase.waitingOn === 'you') {
    return 'Answer them, and the agent writes the draft.'
  }
  return 'You don’t have to do anything now.'
}

/** @riviere-role ui-component */
export function StageGateBar({
  row,
  openCommentCount,
  busy,
  saveState,
  shipped,
  agentIsAbsent,
  hasResult,
  onShowComments,
  onApprove,
  onReturn,
}: Readonly<StageGateBarProps>): ReactElement {
  const blocker = approvalBlocker({ openCommentCount, saveState })
  const circumstances = { agentIsAbsent, hasResult }
  const readyForReview = isReadyForReview(row)
  return (
    <section
      aria-label="What to do in this stage"
      className="cad-panel flex min-h-14 flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-2.5"
    >
      <div className="flex min-w-0 flex-1 basis-72 flex-wrap items-center gap-x-3 gap-y-1">
        <StatusSignal {...stageSignal(row, circumstances)} />
        <p className="min-w-0 flex-1 basis-60 text-body text-[var(--cad-ink)]">
          {readyForReview && blocker !== undefined ? blocker : nextStepFor(row, circumstances)}
        </p>
      </div>
      {readyForReview && openCommentCount > 0 && onShowComments !== undefined ? (
        <Button onClick={onShowComments}>Show the comments</Button>
      ) : null}
      {readyForReview ? (
        <Button variant="primary" disabled={busy || blocker !== undefined} onClick={onApprove}>
          Approve
        </Button>
      ) : null}
      {row.state === 'complete' && !shipped ? (
        <ConfirmedActionButton
          label="Reopen this stage"
          question={`Reopen “${row.label}”?`}
          consequence="You then approve this stage and every stage after it again. No document is deleted."
          confirmLabel="Reopen"
          busy={busy}
          onConfirm={onReturn}
        />
      ) : null}
    </section>
  )
}
