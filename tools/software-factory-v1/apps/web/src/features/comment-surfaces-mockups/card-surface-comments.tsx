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

const PUNCH_ROWS = ['1', '2', '3', '4', '5', '6'] as const

function ThreadedCord({ active }: Readonly<{ readonly active: boolean }>): ReactElement {
  return (
    <svg
      width="26"
      height="14"
      viewBox="0 0 26 14"
      fill="none"
      aria-hidden="true"
      className={active ? 'cs-cord cs-cord-active' : 'cs-cord'}
    >
      <path
        d="M0 9C4 9 5 4 9 4C13 4 14 10 18 10C21 10 22 6 26 6"
        stroke="currentColor"
        strokeWidth="1.4"
        fill="none"
      />
    </svg>
  )
}

function CardMarker({
  serial,
  active,
}: Readonly<{ readonly serial: string; readonly active: boolean }>): ReactElement {
  return (
    <span
      aria-hidden="true"
      data-card-marker={serial}
      className={active ? 'cs-card-tick cs-card-tick-active' : 'cs-card-tick'}
    >
      {serial}
      <ThreadedCord active={active} />
    </span>
  )
}

function PunchColumn(): ReactElement {
  return (
    <span aria-hidden="true" className="cs-card-punches">
      {PUNCH_ROWS.map((row) => (
        <span key={row} className="cs-card-punch" />
      ))}
    </span>
  )
}

function PunchedCard({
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
      data-comment-surface="punched-card-frame"
      data-comment-anchor={slot.comment.id}
      data-comment-active={active ? 'true' : 'false'}
      className={active ? 'cs-card-frame cs-card-frame-active' : 'cs-card-frame'}
    >
      <div className="cs-card">
        <PunchColumn />
        <div className="cs-card-body">
          <header className="cs-card-head">
            <button
              type="button"
              aria-pressed={active}
              aria-label={`Focus comment ${slot.comment.id}`}
              onClick={onSelect}
              className="cs-card-selector"
            >
              {slot.comment.id}
            </button>
            <CommentSurfaceStatus status={slot.comment.status} material="card" />
          </header>
          <CommentSurfaceMessage comment={slot.comment} material="card" />
          <CommentSurfacePassageQuote comment={slot.comment} material="card" />
          <footer className="cs-card-foot">
            <CommentSurfaceReplyMeta comment={slot.comment} material="card" />
            <span aria-hidden="true" className="cs-card-code">
              {`||| ${slot.comment.id}`}
            </span>
          </footer>
        </div>
      </div>
    </article>
  )
}

/** @riviere-role ui-component */
export function CardSurfaceComments({
  slots,
}: Readonly<{ readonly slots: StudyCommentSlots }>): ReactElement {
  const [activeId, setActiveId] = useState(slots.problem.comment.id)
  const orderedSlots = studyCommentSlotOrder(slots)

  return (
    <div className="cs-stage" data-comment-treatment="punched-card">
      <div className="cs-sheet">
        <StudyMockupDocumentColumn
          activeAnchorId={activeId}
          onSelectAnchor={setActiveId}
          maintainerMarker={
            <CardMarker
              serial={slots.maintainer.comment.id}
              active={activeId === slots.maintainer.comment.id}
            />
          }
          problemMarker={
            <CardMarker
              serial={slots.problem.comment.id}
              active={activeId === slots.problem.comment.id}
            />
          }
        />
      </div>
      <aside aria-label="Punched card comments" className="cs-margin">
        <div className="cs-card-stack">
          {orderedSlots.map((slot) => (
            <PunchedCard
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
