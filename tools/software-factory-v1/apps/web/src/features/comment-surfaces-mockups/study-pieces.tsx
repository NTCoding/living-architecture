import { ArrowUpRight } from 'lucide-react'
import type { ReactElement } from 'react'
import { Button, Modal } from '../../design-system/primitives'

/** @riviere-role ui-component */
export type StudyCommentSurfaceTone = 'light' | 'dark'

/** @riviere-role ui-component */
export interface StudyThreadOption {
  readonly label: string
  readonly detail: string
}

/** @riviere-role ui-component */
export interface StudyCommentThread {
  readonly id: string
  readonly quote: string
  readonly status: 'open' | 'resolved'
  readonly you: string
  readonly agent: string
  readonly options?: readonly StudyThreadOption[]
  readonly messages: number
  readonly lastReply: string
  readonly unread: number
}

/** @riviere-role ui-component */
export interface StudyCommentSlot {
  readonly ordinal: number
  readonly comment: StudyCommentThread
}

/** @riviere-role ui-component */
export interface StudyCommentSlots {
  readonly maintainer: StudyCommentSlot
  readonly problem: StudyCommentSlot
}

/** @riviere-role ui-component */
export interface CommentSurfaceStudy {
  readonly ordinal: string
  readonly name: string
  readonly difference: string
  readonly material: string
  readonly construction: string
  readonly connection: string
}

/** @riviere-role ui-component */
export function studyCommentSlotOrder(slots: StudyCommentSlots): readonly StudyCommentSlot[] {
  return [slots.maintainer, slots.problem]
}

const LIGHT_STATUS_INK: Readonly<Record<StudyCommentThread['status'], string>> = {
  open: 'text-[var(--cad-blue-ink)]',
  resolved: 'text-[var(--cad-teal-ink)]',
}

const DARK_STATUS_INK: Readonly<Record<StudyCommentThread['status'], string>> = {
  open: 'text-[var(--cad-navy-blue-ink)]',
  resolved: 'text-[var(--cad-navy-teal-ink)]',
}

/** @riviere-role ui-component */
export function StudyCommentMessage({
  comment,
  tone = 'light',
}: Readonly<{
  readonly comment: StudyCommentThread
  readonly tone?: StudyCommentSurfaceTone | undefined
}>): ReactElement {
  const inkClass = tone === 'dark' ? 'text-[var(--cad-navy-ink)]' : 'text-[var(--cad-ink)]'
  return (
    <span data-comment-message="" className={`block text-[13px] leading-[1.48] ${inkClass}`}>
      {comment.you}
    </span>
  )
}

/** @riviere-role ui-component */
export function StudyCommentPassageQuote({
  comment,
  tone = 'light',
}: Readonly<{
  readonly comment: StudyCommentThread
  readonly tone?: StudyCommentSurfaceTone | undefined
}>): ReactElement {
  const inkClass = tone === 'dark' ? 'text-[var(--cad-navy-fg)]' : 'text-[var(--cad-ink)]'
  return (
    <span className={`block font-mono text-[11px] leading-snug ${inkClass}`}>
      {`“${comment.quote}”`}
    </span>
  )
}

/** @riviere-role ui-component */
export function StudyCommentAuthorLabel({
  comment,
  tone = 'light',
}: Readonly<{
  readonly comment: StudyCommentThread
  readonly tone?: StudyCommentSurfaceTone | undefined
}>): ReactElement {
  const inkClass = tone === 'dark' ? 'text-[var(--cad-navy-muted-hi)]' : 'text-[var(--cad-ink-2)]'
  return (
    <span className={`font-mono text-[10.5px] tracking-wider uppercase ${inkClass}`}>
      {`${comment.id} · you`}
    </span>
  )
}

/** @riviere-role ui-component */
export function StudyCommentStatusWord({
  comment,
  tone = 'light',
}: Readonly<{
  readonly comment: StudyCommentThread
  readonly tone?: StudyCommentSurfaceTone | undefined
}>): ReactElement {
  const statusMap = tone === 'dark' ? DARK_STATUS_INK : LIGHT_STATUS_INK
  return (
    <span
      className={`shrink-0 font-mono text-[10.5px] font-semibold tracking-wider uppercase ${statusMap[comment.status]}`}
    >
      {comment.status}
    </span>
  )
}

/** @riviere-role ui-component */
export function StudyUnreadReplyChip({
  unread,
  tone = 'light',
}: Readonly<{
  readonly unread: number
  readonly tone?: StudyCommentSurfaceTone | undefined
}>): ReactElement {
  const textClass = tone === 'dark' ? 'text-[var(--cad-navy-ink)]' : 'text-[var(--cad-ink)]'
  const dotClass =
    tone === 'dark' ? 'bg-[var(--cad-navy-blue-ink)]' : 'bg-[var(--cad-blue-ink)]'
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold tracking-wider uppercase ${textClass}`}
    >
      <span className={`inline-block h-[6px] w-[6px] rounded-cad ${dotClass}`} />
      {`${String(unread)} new`}
    </span>
  )
}

/** @riviere-role ui-component */
export function StudyCommentReplyMeta({
  comment,
  tone = 'light',
}: Readonly<{
  readonly comment: StudyCommentThread
  readonly tone?: StudyCommentSurfaceTone | undefined
}>): ReactElement {
  const inkClass = tone === 'dark' ? 'text-[var(--cad-navy-muted-hi)]' : 'text-[var(--cad-ink-2)]'
  return (
    <span className={`font-mono text-[10.5px] ${inkClass}`}>
      {`${String(comment.messages)} messages · replied ${comment.lastReply.toLowerCase()}`}
    </span>
  )
}

/** @riviere-role ui-component */
export function StudyOpenThreadControl({
  comment,
  onOpenThread,
  tone = 'light',
}: Readonly<{
  readonly comment: StudyCommentThread
  readonly onOpenThread: (threadId: string) => void
  readonly tone?: StudyCommentSurfaceTone | undefined
}>): ReactElement {
  const inkClass =
    tone === 'dark'
      ? 'text-[var(--cad-navy-ink)] hover:text-[var(--cad-navy-blue-ink)]'
      : 'text-[var(--cad-ink)] hover:text-[var(--cad-blue-ink)]'
  return (
    <button
      type="button"
      aria-label={`Open comment ${comment.id}`}
      onClick={() => {
        onOpenThread(comment.id)
      }}
      className={`-m-1 flex cursor-pointer items-center gap-1 border-0 bg-transparent p-1 font-mono text-[10.5px] font-semibold tracking-wider uppercase ${inkClass}`}
    >
      Open
      <ArrowUpRight size={13} aria-hidden="true" />
    </button>
  )
}

/** @riviere-role ui-component */
export function StudyCommentFoot({
  comment,
  onOpenThread,
  tone = 'light',
}: Readonly<{
  readonly comment: StudyCommentThread
  readonly onOpenThread: (threadId: string) => void
  readonly tone?: StudyCommentSurfaceTone | undefined
}>): ReactElement {
  return (
    <span className="flex items-center justify-between gap-3">
      {comment.unread > 0 ? (
        <StudyUnreadReplyChip unread={comment.unread} tone={tone} />
      ) : (
        <StudyCommentReplyMeta comment={comment} tone={tone} />
      )}
      <StudyOpenThreadControl comment={comment} onOpenThread={onOpenThread} tone={tone} />
    </span>
  )
}

/** @riviere-role ui-component */
export function StudyCommentCounts({
  comments,
}: Readonly<{ readonly comments: readonly StudyCommentThread[] }>): ReactElement {
  const openCount = comments.filter((comment) => comment.status === 'open').length
  const unreadCount = comments.reduce((total, comment) => total + comment.unread, 0)
  return (
    <span className="flex items-center gap-3 font-mono text-[10.5px] tracking-wider uppercase">
      <span className="font-semibold text-[var(--cad-ink)]">Comments</span>
      <span className="text-[var(--cad-ink-2)]">{`${String(openCount)} open`}</span>
      {unreadCount === 0 ? null : <StudyUnreadReplyChip unread={unreadCount} />}
    </span>
  )
}

/** @riviere-role ui-component */
export function StudyCommentAnchorMark({
  ordinal,
  active = false,
}: Readonly<{
  readonly ordinal: number
  readonly active?: boolean | undefined
}>): ReactElement {
  const toneClass = active ? 'text-[var(--cad-amber-ink)]' : 'text-[var(--cad-blue-ink)]'
  return (
    <sup className={`ml-0.5 font-mono text-[10.5px] font-semibold ${toneClass}`}>
      {String(ordinal)}
    </sup>
  )
}

/** @riviere-role ui-component */
export function StudyEpicBadge(): ReactElement {
  return (
    <span className="cad-card inline-flex items-center px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--cad-ink)]">
      EP-15
    </span>
  )
}

/** @riviere-role ui-component */
export function StudyThreadModal({
  thread,
  open,
  onOpenChange,
}: Readonly<{
  readonly thread: StudyCommentThread
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}>): ReactElement {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`“${thread.quote}”`}
      description="The comment opens full size so you can read it and answer it properly."
    >
      <div className="space-y-2">
        <div className="rounded-cad border border-[var(--cad-line)] bg-white p-2.5">
          <div className="mb-1 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
            You
          </div>
          <p className="m-0 text-[14px] leading-normal text-[var(--cad-ink)]">{thread.you}</p>
        </div>
        <div className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)]/70 p-2.5">
          <div className="mb-1 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
            Agent
          </div>
          <p className="m-0 text-[14px] leading-normal text-[var(--cad-ink)]">{thread.agent}</p>
          {thread.options === undefined ? null : (
            <ul className="m-0 mt-2 list-none space-y-1 p-0">
              {thread.options.map((option) => (
                <li
                  key={option.label}
                  className="rounded-cad border border-[var(--cad-line)] bg-white px-2 py-1.5"
                >
                  <div className="text-[13px] font-medium text-[var(--cad-ink)]">
                    {option.label}
                  </div>
                  <div className="text-[12px] text-[var(--cad-ink)]">{option.detail}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-cad border border-[var(--cad-line)] bg-white px-2.5 py-3 text-[12.5px] text-[var(--cad-ink)]">
          <div style={{ minHeight: '96px' }}>Reply. This box grows and you can paste into it.</div>
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm">
            Resolve
          </Button>
          <Button variant="primary" size="sm">
            Reply
          </Button>
        </div>
      </div>
    </Modal>
  )
}
