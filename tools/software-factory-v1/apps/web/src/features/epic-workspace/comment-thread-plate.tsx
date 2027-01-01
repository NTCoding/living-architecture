import {
  CommentThreadReading,
  type CommentMessageSnapshot,
  type CommentThreadSnapshot,
} from '@software-factory/planning-published-language'
import { ArrowUpRight, ChevronDown, ChevronRight, Crosshair } from 'lucide-react'
import {
  useLayoutEffect,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type SyntheticEvent,
} from 'react'
import { Button, Modal } from '../../design-system/primitives'
import { CalloutPlateFrame } from './callout-plate'
import { ThreadUnreadChip } from './thread-unread-chip'

/** @riviere-role ui-component */
export interface CommentThreadPlateProps {
  readonly thread: CommentThreadSnapshot
  readonly selected: boolean
  readonly expanded: boolean
  readonly busy: boolean
  readonly onSelect: () => void
  readonly onRevealPassage: () => void
  readonly onToggleExpanded: () => void
  readonly onReply: (body: string) => Promise<boolean>
  readonly onResolve: () => Promise<void>
  readonly onReopen: () => Promise<void>
  readonly onPlateResized: () => void
}

const COMPOSER_BUTTON_CLASS =
  'mt-0.5 cursor-pointer border-0 bg-transparent p-0 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase hover:underline'

function messageCountLabel(count: number): string {
  return count === 1 ? '1 message' : `${String(count)} messages`
}

function authorLabel(author: CommentMessageSnapshot['author']): string {
  return author === 'agent' ? 'Agent:' : 'You:'
}

function ThreadStatusWord({
  isDetached,
  isResolved,
}: Readonly<{ readonly isDetached: boolean; readonly isResolved: boolean }>): ReactElement | null {
  if (isDetached) {
    return (
      <span className="shrink-0 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-amber-ink)] uppercase">
        PASSAGE CHANGED
      </span>
    )
  }
  if (isResolved) {
    return (
      <span className="shrink-0 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-teal-ink)] uppercase">
        RESOLVED
      </span>
    )
  }
  return null
}

function ThreadMessage({
  message,
  onPlateResized,
}: Readonly<{
  readonly message: CommentMessageSnapshot
  readonly onPlateResized: () => void
}>): ReactElement {
  const [revealed, setRevealed] = useState(false)
  const [holdsMoreLines, setHoldsMoreLines] = useState(false)
  const [messageBody, setMessageBody] = useState<HTMLDivElement | null>(null)

  useLayoutEffect(() => {
    if (messageBody === null || revealed) {
      return
    }
    const nextHoldsMoreLines = messageBody.scrollHeight > messageBody.clientHeight
    if (nextHoldsMoreLines === holdsMoreLines) {
      return
    }
    setHoldsMoreLines(nextHoldsMoreLines)
    onPlateResized()
  })

  const clampClass = revealed ? 'cad-comment-prose' : 'cad-comment-prose cad-comment-clamp-4'

  return (
    <div className="mb-1.5 min-w-0">
      <div
        ref={setMessageBody}
        data-testid={`thread-message-${message.id}`}
        className={`text-[13px] leading-[1.55] text-[var(--cad-ink)] ${clampClass}`}
      >
        <b className="mr-1 capitalize">{authorLabel(message.author)}</b>
        {message.body}
      </div>
      {holdsMoreLines ? (
        <button
          type="button"
          aria-expanded={revealed}
          aria-label={
            revealed ? `Show less of message ${message.id}` : `Show the whole message ${message.id}`
          }
          onClick={() => {
            setRevealed((current) => !current)
            onPlateResized()
          }}
          className={COMPOSER_BUTTON_CLASS}
        >
          {revealed ? 'Less' : 'More'}
        </button>
      ) : null}
    </div>
  )
}

function submitsOnKey(event: KeyboardEvent<HTMLTextAreaElement>): boolean {
  return event.key === 'Enter' && (event.altKey || event.metaKey || event.ctrlKey)
}

function ReplyComposer({
  label,
  value,
  placeholder,
  onSubmit,
  onValueChange,
}: Readonly<{
  readonly label: string
  readonly value: string
  readonly placeholder: string
  readonly onSubmit: () => void
  readonly onValueChange: (value: string) => void
}>): ReactElement {
  return (
    <textarea
      aria-label={label}
      value={value}
      rows={2}
      placeholder={placeholder}
      onChange={(event) => {
        onValueChange(event.target.value)
      }}
      onKeyDown={(event) => {
        if (!submitsOnKey(event)) {
          return
        }
        event.preventDefault()
        onSubmit()
      }}
      className="cad-comment-composer mt-1.5 w-full rounded-cad border border-[var(--cad-line)] bg-white px-2.5 py-2 text-[13px] leading-[1.5] text-[var(--cad-ink)] outline-none placeholder:text-[var(--cad-ink-2)] focus:border-[var(--cad-blue)]"
    />
  )
}

function ResolvedThreadRow({
  thread,
  onOpen,
}: Readonly<{
  readonly thread: CommentThreadSnapshot
  readonly onOpen: () => void
}>): ReactElement {
  return (
    <button
      type="button"
      aria-expanded={false}
      aria-label={`Show thread ${thread.id}`}
      onClick={onOpen}
      className="flex w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent px-2.5 py-1 text-left"
    >
      <span className="min-w-0 truncate font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink-2)]">
        {thread.id}
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        <ThreadUnreadChip
          threadId={thread.id}
          unreadCount={CommentThreadReading.fromSnapshot(thread).unreadMessages().length}
        />
        <ThreadStatusWord isDetached={false} isResolved />
      </span>
    </button>
  )
}

/** @riviere-role ui-component */
export function CommentThreadPlate({
  thread,
  selected,
  expanded,
  busy,
  onSelect,
  onRevealPassage,
  onToggleExpanded,
  onReply,
  onResolve,
  onReopen,
  onPlateResized,
}: Readonly<CommentThreadPlateProps>): ReactElement {
  const [replyBody, setReplyBody] = useState('')
  const [fullThreadOpen, setFullThreadOpen] = useState(false)
  const [plateElement, setPlateElement] = useState<HTMLElement | null>(null)
  const [reportedHeight, setReportedHeight] = useState<number | undefined>(undefined)
  const isDetached = thread.anchorState === 'detached'
  const isResolved = thread.status === 'resolved'
  const idInkClass = isResolved ? 'text-[var(--cad-ink-2)]' : 'text-[var(--cad-blue-ink)]'
  const focusLabel = isDetached
    ? `Focus thread ${thread.id}, detached from the passage`
    : `Focus thread ${thread.id}`
  const replyText = replyBody.trim()
  const canReply = !busy && replyText.length > 0

  useLayoutEffect(() => {
    if (plateElement === null) {
      return
    }
    const height = Math.round(plateElement.getBoundingClientRect().height)
    if (height === reportedHeight) {
      return
    }
    setReportedHeight(height)
    onPlateResized()
  })

  function submitReply(): void {
    if (!canReply) {
      return
    }
    void onReply(replyText).then((posted) => {
      setReplyBody((words) => (posted ? '' : words))
    })
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault()
    submitReply()
  }

  function renderStatusAction(): ReactElement {
    if (isResolved) {
      return (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => {
            void onReopen()
          }}
        >
          Reopen
        </Button>
      )
    }
    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={busy}
        onClick={() => {
          void onResolve()
        }}
      >
        Resolve
      </Button>
    )
  }

  if (isResolved && !expanded) {
    return (
      <CalloutPlateFrame
        surface="thread"
        testId={`thread-card-${thread.id}`}
        active={selected}
        resolved={isResolved}
        plateElementRef={setPlateElement}
      >
        <ResolvedThreadRow thread={thread} onOpen={onToggleExpanded} />
      </CalloutPlateFrame>
    )
  }

  return (
    <CalloutPlateFrame
      surface="thread"
      testId={`thread-card-${thread.id}`}
      active={selected}
      resolved={isResolved}
      plateElementRef={setPlateElement}
    >
      <div className="cad-callout-datum-bar flex items-center gap-2 px-2.5 py-1">
        <button
          type="button"
          aria-pressed={selected}
          aria-label={focusLabel}
          onClick={onSelect}
          className={`min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-left font-mono text-[10.5px] font-semibold tracking-wider ${idInkClass}`}
        >
          {thread.id}
        </button>
        <ThreadUnreadChip
          threadId={thread.id}
          unreadCount={CommentThreadReading.fromSnapshot(thread).unreadMessages().length}
        />
        <ThreadStatusWord isDetached={isDetached} isResolved={isResolved} />
        {isDetached ? null : (
          <button
            type="button"
            aria-label={`Show the passage for ${thread.id}`}
            title="Show the passage"
            onClick={onRevealPassage}
            className="-my-0.5 grid h-[15px] w-[15px] shrink-0 cursor-pointer place-items-center border-0 bg-transparent p-0 text-[var(--cad-ink-2)] hover:text-[var(--cad-blue-ink)]"
          >
            <Crosshair size={12} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={expanded ? `Hide thread ${thread.id}` : `Show thread ${thread.id}`}
          onClick={onToggleExpanded}
          className="-my-0.5 grid h-[15px] w-[15px] shrink-0 cursor-pointer place-items-center border-0 bg-transparent p-0 text-[var(--cad-ink-2)] hover:text-[var(--cad-blue-ink)]"
        >
          {expanded ? (
            <ChevronDown size={12} aria-hidden="true" />
          ) : (
            <ChevronRight size={12} aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded ? (
        <div className="block min-w-0 px-2.5 py-2">
          {thread.messages.map((message) => (
            <ThreadMessage key={message.id} message={message} onPlateResized={onPlateResized} />
          ))}
          <span className="cad-comment-prose mt-2 block border-t border-[var(--cad-line-soft)] pt-1.5 font-mono text-[11.5px] leading-snug text-[var(--cad-ink)]">
            {`“${thread.anchor.quote}”`}
          </span>
        </div>
      ) : null}

      <div className="px-2.5 pb-2">
        <div className="flex items-center justify-between gap-2 border-t border-[var(--cad-line-soft)] pt-1.5 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
          <span className="truncate">{messageCountLabel(thread.messages.length)}</span>
          {expanded ? (
            <button
              type="button"
              aria-label={`Open ${thread.id} full size`}
              onClick={() => {
                setFullThreadOpen(true)
              }}
              className="-my-0.5 flex shrink-0 cursor-pointer items-center gap-1 border-0 bg-transparent p-0.5 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink)] uppercase hover:text-[var(--cad-blue-ink)]"
            >
              Open
              <ArrowUpRight size={12} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {expanded ? (
          <form className="mt-1.5 space-y-1.5" onSubmit={handleSubmit}>
            <ReplyComposer
              label={`Reply to ${thread.id}`}
              value={replyBody}
              placeholder="Reply. This box grows and you can paste into it."
              onSubmit={submitReply}
              onValueChange={setReplyBody}
            />
            <div className="flex items-center gap-1.5">
              <Button type="submit" size="sm" variant="primary" disabled={!canReply}>
                Reply
              </Button>
              {renderStatusAction()}
            </div>
          </form>
        ) : null}
      </div>

      <Modal
        open={fullThreadOpen}
        onOpenChange={setFullThreadOpen}
        title={`Thread ${thread.id}`}
        description={`On the passage "${thread.anchor.quote}"`}
      >
        <div className="space-y-2">
          <div className="max-h-[46vh] space-y-2 overflow-y-auto rounded-cad border border-[var(--cad-line)] bg-white p-3">
            {thread.messages.map((message) => (
              <p
                key={message.id}
                data-testid={`full-thread-message-${message.id}`}
                className="cad-comment-prose m-0 min-w-0 text-[14px] leading-relaxed text-[var(--cad-ink)]"
              >
                <b className="mr-1 capitalize">{authorLabel(message.author)}</b>
                {message.body}
              </p>
            ))}
          </div>
          <ReplyComposer
            label={`Reply to ${thread.id} full size`}
            value={replyBody}
            placeholder="Reply. This box grows and you can paste into it."
            onSubmit={submitReply}
            onValueChange={setReplyBody}
          />
          <div className="flex items-center justify-end gap-2">
            {renderStatusAction()}
            <Button
              size="sm"
              variant="primary"
              disabled={!canReply}
              onClick={() => {
                submitReply()
              }}
            >
              Reply
            </Button>
          </div>
        </div>
      </Modal>
    </CalloutPlateFrame>
  )
}
