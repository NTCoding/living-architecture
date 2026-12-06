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
  RailPassageTick,
} from './comment-surface-pieces'

function RailSlotLeader({ active }: Readonly<{ readonly active: boolean }>): ReactElement {
  return (
    <svg
      width="22"
      height="12"
      viewBox="0 0 22 12"
      fill="none"
      aria-hidden="true"
      className={active ? 'cs-leader cs-leader-active' : 'cs-leader'}
    >
      <circle cx="4" cy="6" r="2.6" stroke="currentColor" strokeWidth="1" />
      <line x1="6.6" y1="6" x2="22" y2="6" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}

function MachinedSlot({
  slot,
  active,
  onSelect,
}: Readonly<{
  readonly slot: StudyCommentSlot
  readonly active: boolean
  readonly onSelect: () => void
}>): ReactElement {
  return (
    <div className="cs-slot-row">
      <RailSlotLeader active={active} />
      <article
        data-comment-surface="machined-rail-slot"
        data-comment-anchor={slot.comment.id}
        data-comment-active={active ? 'true' : 'false'}
        className={active ? 'cs-slot cs-slot-active' : 'cs-slot'}
      >
        <span aria-hidden="true" className="cs-slot-lip" />
        <header className="cs-slot-head">
          <button
            type="button"
            aria-pressed={active}
            aria-label={`Focus comment ${slot.comment.id}`}
            onClick={onSelect}
            className="cs-slot-selector"
          >
            <span className="cs-slot-serial">{slot.comment.id}</span>
            <span className="cs-slot-author">You</span>
          </button>
          <CommentSurfaceStatus status={slot.comment.status} material="machined" />
        </header>
        <CommentSurfaceMessage comment={slot.comment} material="machined" />
        <CommentSurfacePassageQuote comment={slot.comment} material="machined" />
        <footer className="cs-slot-foot">
          <CommentSurfaceReplyMeta comment={slot.comment} material="machined" />
        </footer>
      </article>
    </div>
  )
}

/** @riviere-role ui-component */
export function RailSurfaceComments({
  slots,
}: Readonly<{ readonly slots: StudyCommentSlots }>): ReactElement {
  const [activeId, setActiveId] = useState(slots.problem.comment.id)
  const orderedSlots = studyCommentSlotOrder(slots)

  return (
    <div className="cs-stage" data-comment-treatment="machined-rail">
      <div className="cs-sheet">
        <StudyMockupDocumentColumn
          activeAnchorId={activeId}
          onSelectAnchor={setActiveId}
          maintainerMarker={
            <RailPassageTick
              serial={slots.maintainer.comment.id}
              active={activeId === slots.maintainer.comment.id}
            />
          }
          problemMarker={
            <RailPassageTick
              serial={slots.problem.comment.id}
              active={activeId === slots.problem.comment.id}
            />
          }
        />
      </div>
      <aside aria-label="Machined aluminium rail comments" className="cs-margin">
        <div className="cs-rail">
          <span aria-hidden="true" className="cs-rail-bolt" />
          <div className="cs-rail-channel">
            {orderedSlots.map((slot) => (
              <MachinedSlot
                key={slot.comment.id}
                slot={slot}
                active={activeId === slot.comment.id}
                onSelect={() => {
                  setActiveId(slot.comment.id)
                }}
              />
            ))}
          </div>
          <span aria-hidden="true" className="cs-rail-bolt" />
        </div>
      </aside>
    </div>
  )
}
