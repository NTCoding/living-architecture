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
  RegistrationCross,
} from './comment-surface-pieces'

function VellumRegistrationTie({ active }: Readonly<{ readonly active: boolean }>): ReactElement {
  return (
    <svg
      width="21"
      height="14"
      viewBox="0 0 21 14"
      fill="none"
      aria-hidden="true"
      className={active ? 'cs-vellum-tie cs-vellum-tie-active' : 'cs-vellum-tie'}
    >
      <circle cx="6" cy="7" r="4" stroke="currentColor" strokeWidth="1" />
      <line x1="1" y1="7" x2="11" y2="7" stroke="currentColor" strokeWidth="1" />
      <line x1="6" y1="2" x2="6" y2="12" stroke="currentColor" strokeWidth="1" />
      <line
        x1="10"
        y1="7"
        x2="21"
        y2="7"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="3 2"
      />
    </svg>
  )
}

function VellumTitleBlock({ slot }: Readonly<{ readonly slot: StudyCommentSlot }>): ReactElement {
  return (
    <div className="cs-vellum-titleblock">
      <span className="cs-vellum-cell">Comment</span>
      <span className="cs-vellum-cell cs-vellum-cell-serial">{slot.comment.id}</span>
      <span className="cs-vellum-cell">{`${String(slot.comment.messages)} replies`}</span>
      <span aria-hidden="true" className="cs-vellum-cell-fill" />
      <span className="cs-vellum-cell">{slot.comment.lastReply}</span>
    </div>
  )
}

function VellumStrip({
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
      data-comment-surface="vellum-strip"
      data-comment-anchor={slot.comment.id}
      data-comment-active={active ? 'true' : 'false'}
      className={active ? 'cs-vellum-strip cs-vellum-strip-active' : 'cs-vellum-strip'}
    >
      <span aria-hidden="true" className="cs-vellum-tape cs-vellum-tape-head" />
      <span aria-hidden="true" className="cs-vellum-tape cs-vellum-tape-foot" />
      <VellumRegistrationTie active={active} />
      <header className="cs-vellum-head">
        <button
          type="button"
          aria-pressed={active}
          aria-label={`Focus comment ${slot.comment.id}`}
          onClick={onSelect}
          className="cs-vellum-selector"
        >
          <span className="cs-vellum-author">You</span>
          <CommentSurfaceReplyMeta comment={slot.comment} material="vellum" />
        </button>
        <CommentSurfaceStatus status={slot.comment.status} material="vellum" />
      </header>
      <CommentSurfaceMessage comment={slot.comment} material="vellum" />
      <CommentSurfacePassageQuote comment={slot.comment} material="vellum" />
      <VellumTitleBlock slot={slot} />
    </article>
  )
}

/** @riviere-role ui-component */
export function VellumSurfaceComments({
  slots,
}: Readonly<{ readonly slots: StudyCommentSlots }>): ReactElement {
  const [activeId, setActiveId] = useState(slots.problem.comment.id)
  const orderedSlots = studyCommentSlotOrder(slots)

  return (
    <div className="cs-vellum-stage" data-comment-treatment="blueprint-vellum">
      <div className="cs-sheet">
        <StudyMockupDocumentColumn
          activeAnchorId={activeId}
          onSelectAnchor={setActiveId}
          maintainerMarker={
            <RegistrationCross
              serial={slots.maintainer.comment.id}
              active={activeId === slots.maintainer.comment.id}
            />
          }
          problemMarker={
            <RegistrationCross
              serial={slots.problem.comment.id}
              active={activeId === slots.problem.comment.id}
            />
          }
        />
      </div>
      <aside aria-label="Blueprint vellum strip comments" className="cs-vellum-margin">
        {orderedSlots.map((slot) => (
          <VellumStrip
            key={slot.comment.id}
            slot={slot}
            active={activeId === slot.comment.id}
            onSelect={() => {
              setActiveId(slot.comment.id)
            }}
          />
        ))}
      </aside>
    </div>
  )
}
