import type { ReactElement } from 'react'
import type { StudyCommentThread } from './study-pieces'

/** @riviere-role ui-component */
export type CommentSurfaceMaterial =
  | 'machined'
  | 'vellum'
  | 'plate'
  | 'readout'
  | 'card'
  | 'roll'

const MESSAGE_CLASS: Readonly<Record<CommentSurfaceMaterial, string>> = {
  machined: 'cs-message cs-message-machined',
  vellum: 'cs-message cs-message-vellum',
  plate: 'cs-message cs-message-plate',
  readout: 'cs-message cs-message-readout',
  card: 'cs-message cs-message-card',
  roll: 'cs-message cs-message-roll',
}

const QUOTE_CLASS: Readonly<Record<CommentSurfaceMaterial, string>> = {
  machined: 'cs-quote cs-quote-machined',
  vellum: 'cs-quote cs-quote-vellum',
  plate: 'cs-quote cs-quote-plate',
  readout: 'cs-quote cs-quote-readout',
  card: 'cs-quote cs-quote-card',
  roll: 'cs-quote cs-quote-roll',
}

const STATUS_CLASS: Readonly<Record<CommentSurfaceMaterial, string>> = {
  machined: 'cs-status-machined',
  vellum: 'cs-status-vellum',
  plate: 'cs-status-plate',
  readout: 'cs-status-readout',
  card: 'cs-status-card',
  roll: 'cs-status-roll',
}

const STATUS_MARK_CLASS: Readonly<Record<CommentSurfaceMaterial, string>> = {
  machined: 'cs-status-mark cs-status-mark-machined',
  vellum: 'cs-status-mark cs-status-mark-vellum',
  plate: 'cs-status-mark cs-status-mark-plate',
  readout: 'cs-status-mark cs-status-mark-readout',
  card: 'cs-status-mark cs-status-mark-card',
  roll: 'cs-status-mark cs-status-mark-roll',
}

const REPLY_META_CLASS: Readonly<Record<CommentSurfaceMaterial, string>> = {
  machined: 'cs-reply-meta-machined',
  vellum: 'cs-reply-meta-vellum',
  plate: 'cs-reply-meta-plate',
  readout: 'cs-reply-meta-readout',
  card: 'cs-reply-meta-card',
  roll: 'cs-reply-meta-roll',
}

const STATUS_WORD: Readonly<Record<StudyCommentThread['status'], string>> = {
  open: 'Open',
  resolved: 'Resolved',
}

/** @riviere-role ui-component */
export function CommentSurfaceMessage({
  comment,
  material,
}: Readonly<{
  readonly comment: StudyCommentThread
  readonly material: CommentSurfaceMaterial
}>): ReactElement {
  return (
    <span data-comment-message="" className={MESSAGE_CLASS[material]}>
      {comment.you}
    </span>
  )
}

/** @riviere-role ui-component */
export function CommentSurfacePassageQuote({
  comment,
  material,
}: Readonly<{
  readonly comment: StudyCommentThread
  readonly material: CommentSurfaceMaterial
}>): ReactElement {
  return (
    <span data-comment-quote="" className={QUOTE_CLASS[material]}>
      {comment.quote}
    </span>
  )
}

/** @riviere-role ui-component */
export function CommentSurfaceStatus({
  status,
  material,
}: Readonly<{
  readonly status: StudyCommentThread['status']
  readonly material: CommentSurfaceMaterial
}>): ReactElement {
  return (
    <span data-comment-status={status} className={STATUS_CLASS[material]}>
      <span aria-hidden="true" className={STATUS_MARK_CLASS[material]} />
      {STATUS_WORD[status]}
    </span>
  )
}

/** @riviere-role ui-component */
export function CommentSurfaceReplyMeta({
  comment,
  material,
}: Readonly<{
  readonly comment: StudyCommentThread
  readonly material: CommentSurfaceMaterial
}>): ReactElement {
  return (
    <span data-comment-reply-meta="" className={REPLY_META_CLASS[material]}>
      <span>{`${String(comment.messages)} replies`}</span>
      <span aria-hidden="true">·</span>
      <span className="cs-reply-meta-quiet">{comment.lastReply}</span>
    </span>
  )
}

/** @riviere-role ui-component */
export function RailPassageTick({
  serial,
  active,
}: Readonly<{
  readonly serial: string
  readonly active: boolean
}>): ReactElement {
  return (
    <span
      aria-hidden="true"
      data-passage-tick={serial}
      className={active ? 'cs-tick cs-tick-active' : 'cs-tick'}
    >
      {serial}
    </span>
  )
}

/** @riviere-role ui-component */
export function RegistrationCross({
  serial,
  active,
}: Readonly<{
  readonly serial: string
  readonly active: boolean
}>): ReactElement {
  return (
    <span
      aria-hidden="true"
      data-registration-cross={serial}
      className={active ? 'cs-registration cs-registration-active' : 'cs-registration'}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <circle cx="7" cy="7" r="4.6" stroke="currentColor" strokeWidth="1" />
        <line x1="7" y1="0.5" x2="7" y2="4" stroke="currentColor" strokeWidth="1" />
        <line x1="7" y1="10" x2="7" y2="13.5" stroke="currentColor" strokeWidth="1" />
        <line x1="0.5" y1="7" x2="4" y2="7" stroke="currentColor" strokeWidth="1" />
        <line x1="10" y1="7" x2="13.5" y2="7" stroke="currentColor" strokeWidth="1" />
      </svg>
    </span>
  )
}
