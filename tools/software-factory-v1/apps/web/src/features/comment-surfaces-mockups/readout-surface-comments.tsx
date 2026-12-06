import { useState, type ReactElement } from 'react'
import { StudyMockupDocumentColumn } from './study-scaffold'
import {
  studyCommentSlotOrder,
  type StudyCommentSlot,
  type StudyCommentSlots,
} from './study-pieces'
import {
  CommentSurfaceMessage,
  CommentSurfacePassageQuote,
  CommentSurfaceReplyMeta,
  CommentSurfaceStatus,
} from './comment-surface-pieces'

const GLYPHS = ['▮▮▯', '▮▯▯', '▮▮▮'] as const

function SignalTrace({ active }: Readonly<{ readonly active: boolean }>): ReactElement {
  return (
    <svg
      width="26"
      height="12"
      viewBox="0 0 26 12"
      fill="none"
      aria-hidden="true"
      className={active ? 'cs-signal cs-signal-active' : 'cs-signal'}
    >
      <path
        d="M0 6H5L7.5 1.5L10.5 10.5L13.5 3.5L16 8L18 6H26"
        stroke="currentColor"
        strokeWidth="1"
        fill="none"
      />
    </svg>
  )
}

function ReadoutMarker({
  serial,
  active,
}: Readonly<{ readonly serial: string; readonly active: boolean }>): ReactElement {
  return (
    <span
      aria-hidden="true"
      data-readout-marker={serial}
      className={active ? 'cs-readout-tick cs-readout-tick-active' : 'cs-readout-tick'}
    >
      {serial}
      <SignalTrace active={active} />
    </span>
  )
}

function ReadoutScreen({
  slot,
  active,
  onSelect,
}: Readonly<{
  readonly slot: StudyCommentSlot
  readonly active: boolean
  readonly onSelect: () => void
}>): ReactElement {
  return (
    <article
      data-comment-surface="phosphor-readout"
      data-comment-anchor={slot.comment.id}
      data-comment-active={active ? 'true' : 'false'}
      className={active ? 'cs-readout cs-readout-active' : 'cs-readout'}
    >
      <span aria-hidden="true" className="cs-readout-toggle" />
      <header className="cs-readout-head">
        <button
          type="button"
          aria-pressed={active}
          aria-label={`Focus comment ${slot.comment.id}`}
          onClick={onSelect}
          className="cs-readout-selector"
        >
          {`> ${slot.comment.id}`}
        </button>
        <span aria-hidden="true" className="cs-readout-glyphs">
          {GLYPHS[slot.ordinal % GLYPHS.length]}
        </span>
      </header>
      <div className="cs-readout-screen">
        <span aria-hidden="true" className="cs-readout-scan" />
        <div className="cs-readout-screen-text">
          <CommentSurfaceMessage comment={slot.comment} material="readout" />
          <CommentSurfacePassageQuote comment={slot.comment} material="readout" />
          <footer className="cs-readout-foot">
            <CommentSurfaceReplyMeta comment={slot.comment} material="readout" />
            <CommentSurfaceStatus status={slot.comment.status} material="readout" />
          </footer>
        </div>
      </div>
      <span aria-hidden="true" className="cs-readout-legend">
        {`TRACE ${slot.comment.id} · STAGE 03`}
      </span>
    </article>
  )
}

/** @riviere-role ui-component */
export function ReadoutSurfaceComments({
  slots,
}: Readonly<{ readonly slots: StudyCommentSlots }>): ReactElement {
  const [activeId, setActiveId] = useState(slots.problem.comment.id)
  const orderedSlots = studyCommentSlotOrder(slots)

  return (
    <div className="cs-stage" data-comment-treatment="phosphor-readout">
      <div className="cs-sheet">
        <StudyMockupDocumentColumn
          activeAnchorId={activeId}
          onSelectAnchor={setActiveId}
          maintainerMarker={
            <ReadoutMarker
              serial={slots.maintainer.comment.id}
              active={activeId === slots.maintainer.comment.id}
            />
          }
          problemMarker={
            <ReadoutMarker
              serial={slots.problem.comment.id}
              active={activeId === slots.problem.comment.id}
            />
          }
        />
      </div>
      <aside aria-label="Phosphor readout comments" className="cs-margin">
        <div className="cs-readout-stack">
          {orderedSlots.map((slot) => (
            <ReadoutScreen
              key={slot.comment.id}
              slot={slot}
              active={activeId === slot.comment.id}
              onSelect={() => {
                setActiveId(slot.comment.id)
              }}
            />
          ))}
        </div>
      </aside>
    </div>
  )
}
