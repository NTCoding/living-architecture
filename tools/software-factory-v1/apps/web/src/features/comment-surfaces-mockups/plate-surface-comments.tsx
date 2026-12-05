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

function WitnessArrow({ active }: Readonly<{ readonly active: boolean }>): ReactElement {
  return (
    <svg
      width="24"
      height="10"
      viewBox="0 0 24 10"
      fill="none"
      aria-hidden="true"
      className={active ? 'cs-witness cs-witness-active' : 'cs-witness'}
    >
      <line x1="0" y1="5" x2="17" y2="5" stroke="currentColor" strokeWidth="1" />
      <path d="M17 1.6L23 5L17 8.4" stroke="currentColor" strokeWidth="1" fill="none" />
    </svg>
  )
}

function PlateMarker({
  serial,
  active,
}: Readonly<{ readonly serial: string; readonly active: boolean }>): ReactElement {
  return (
    <span
      aria-hidden="true"
      data-plate-marker={serial}
      className={active ? 'cs-plate-tick cs-plate-tick-active' : 'cs-plate-tick'}
    >
      {serial}
      <WitnessArrow active={active} />
    </span>
  )
}

function RivetedPlate({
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
      data-comment-surface="riveted-inspection-plate"
      data-comment-anchor={slot.comment.id}
      data-comment-active={active ? 'true' : 'false'}
      className={active ? 'cs-plate cs-plate-active' : 'cs-plate'}
    >
      <span aria-hidden="true" className="cs-plate-rivet cs-plate-rivet-nw" />
      <span aria-hidden="true" className="cs-plate-rivet cs-plate-rivet-ne" />
      <span aria-hidden="true" className="cs-plate-rivet cs-plate-rivet-sw" />
      <span aria-hidden="true" className="cs-plate-rivet cs-plate-rivet-se" />
      <header className="cs-plate-head">
        <button
          type="button"
          aria-pressed={active}
          aria-label={`Focus comment ${slot.comment.id}`}
          onClick={onSelect}
          className="cs-plate-selector"
        >
          <span className="cs-plate-serial">{slot.comment.id}</span>
          <span className="cs-plate-author">You</span>
        </button>
        <CommentSurfaceStatus status={slot.comment.status} material="plate" />
      </header>
      <CommentSurfaceMessage comment={slot.comment} material="plate" />
      <CommentSurfacePassageQuote comment={slot.comment} material="plate" />
      <footer className="cs-plate-foot">
        <CommentSurfaceReplyMeta comment={slot.comment} material="plate" />
        <span aria-hidden="true" className="cs-plate-stamp">
          {`SPEC ${slot.comment.id}`}
        </span>
      </footer>
    </article>
  )
}

/** @riviere-role ui-component */
export function PlateSurfaceComments({
  slots,
}: Readonly<{ readonly slots: StudyCommentSlots }>): ReactElement {
  const [activeId, setActiveId] = useState(slots.problem.comment.id)
  const orderedSlots = studyCommentSlotOrder(slots)

  return (
    <div className="cs-stage" data-comment-treatment="riveted-plate">
      <div className="cs-sheet">
        <StudyMockupDocumentColumn
          activeAnchorId={activeId}
          onSelectAnchor={setActiveId}
          maintainerMarker={
            <PlateMarker
              serial={slots.maintainer.comment.id}
              active={activeId === slots.maintainer.comment.id}
            />
          }
          problemMarker={
            <PlateMarker
              serial={slots.problem.comment.id}
              active={activeId === slots.problem.comment.id}
            />
          }
        />
      </div>
      <aside aria-label="Riveted inspection plate comments" className="cs-margin">
        <div className="cs-plate-stack">
          {orderedSlots.map((slot) => (
            <RivetedPlate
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
