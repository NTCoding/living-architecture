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

function TearLine({ active }: Readonly<{ readonly active: boolean }>): ReactElement {
  return (
    <svg
      width="24"
      height="10"
      viewBox="0 0 24 10"
      fill="none"
      aria-hidden="true"
      className={active ? 'cs-tear cs-tear-active' : 'cs-tear'}
    >
      <line
        x1="0"
        y1="5"
        x2="24"
        y2="5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeDasharray="2 2.5"
      />
    </svg>
  )
}

function PerforationMarker({
  serial,
  active,
}: Readonly<{ readonly serial: string; readonly active: boolean }>): ReactElement {
  return (
    <span
      aria-hidden="true"
      data-perforation-marker={serial}
      className={active ? 'cs-roll-tick cs-roll-tick-active' : 'cs-roll-tick'}
    >
      <TearLine active={active} />
      {serial}
    </span>
  )
}

function RollSheet({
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
      data-comment-surface="plotter-paper-roll"
      data-comment-anchor={slot.comment.id}
      data-comment-active={active ? 'true' : 'false'}
      className={active ? 'cs-roll cs-roll-active' : 'cs-roll'}
    >
      <span aria-hidden="true" className="cs-roll-spool">
        <span className="cs-roll-spool-core" />
      </span>
      <div className="cs-roll-paper">
        <header className="cs-roll-head">
          <button
            type="button"
            aria-pressed={active}
            aria-label={`Focus comment ${slot.comment.id}`}
            onClick={onSelect}
            className="cs-roll-selector"
          >
            {slot.comment.id}
          </button>
          <CommentSurfaceStatus status={slot.comment.status} material="roll" />
        </header>
        <CommentSurfaceMessage comment={slot.comment} material="roll" />
        <CommentSurfacePassageQuote comment={slot.comment} material="roll" />
        <footer className="cs-roll-foot">
          <CommentSurfaceReplyMeta comment={slot.comment} material="roll" />
        </footer>
        <span aria-hidden="true" className="cs-roll-perforation" />
      </div>
    </article>
  )
}

/** @riviere-role ui-component */
export function RollSurfaceComments({
  slots,
}: Readonly<{ readonly slots: StudyCommentSlots }>): ReactElement {
  const [activeId, setActiveId] = useState(slots.problem.comment.id)
  const orderedSlots = studyCommentSlotOrder(slots)

  return (
    <div className="cs-stage" data-comment-treatment="plotter-roll">
      <div className="cs-sheet">
        <StudyMockupDocumentColumn
          activeAnchorId={activeId}
          onSelectAnchor={setActiveId}
          maintainerMarker={
            <PerforationMarker
              serial={slots.maintainer.comment.id}
              active={activeId === slots.maintainer.comment.id}
            />
          }
          problemMarker={
            <PerforationMarker
              serial={slots.problem.comment.id}
              active={activeId === slots.problem.comment.id}
            />
          }
        />
      </div>
      <aside aria-label="Plotter paper roll comments" className="cs-margin">
        <div className="cs-roll-stack">
          {orderedSlots.map((slot) => (
            <RollSheet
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
