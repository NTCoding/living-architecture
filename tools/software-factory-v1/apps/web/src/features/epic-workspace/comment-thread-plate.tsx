import {
  CommentThreadReading,
  type CommentThreadSnapshot,
} from '@software-factory/planning-published-language'
import { ChevronUp, LocateFixed, Maximize2 } from 'lucide-react'
import { useLayoutEffect, useState, type ReactElement, type SyntheticEvent } from 'react'
import { Button, counted, Modal, StatusSignal } from '../../design-system/primitives'
import { CommentComposer } from './comment-composer'
import { CommentMessage, commentAuthorName } from './comment-message'
import { ThreadUnreadChip } from './thread-unread-chip'

/** @riviere-role ui-component */
export interface CommentThreadPlateProps {
  readonly thread: CommentThreadSnapshot
  readonly selected: boolean
  readonly expanded: boolean
  readonly busy: boolean
  readonly onOpen: () => void
  readonly onClose: () => void
  readonly onRevealPassage: () => void
  readonly onReply: (body: string) => Promise<boolean>
  readonly onResolve: () => Promise<void>
  readonly onReopen: () => Promise<void>
  readonly onPlateResized: () => void
}

function ThreadSignals({
  thread,
}: Readonly<{ readonly thread: CommentThreadSnapshot }>): ReactElement {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <ThreadUnreadChip
        threadId={thread.id}
        unreadCount={CommentThreadReading.fromSnapshot(thread).unreadMessages().length}
      />
      {thread.anchorState === 'detached' ? (
        <StatusSignal tone="amber" label="Passage changed" />
      ) : null}
      {thread.status === 'resolved' ? <StatusSignal tone="teal" label="Resolved" /> : null}
    </span>
  )
}

function PlateAction({
  label,
  icon,
  onClick,
}: Readonly<{
  readonly label: string
  readonly icon: ReactElement
  readonly onClick: () => void
}>): ReactElement {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid h-7 w-7 cursor-pointer place-items-center rounded-cad text-[var(--cad-ink-2)] hover:bg-[var(--cad-neutral-tint)] hover:text-[var(--cad-ink)]"
    >
      {icon}
    </button>
  )
}

/** The first words of a comment. A click opens the whole conversation. */
function ClosedPlate({
  thread,
  onOpen,
}: Readonly<{
  readonly thread: CommentThreadSnapshot
  readonly onOpen: () => void
}>): ReactElement {
  const replyCount = thread.messages.length - 1
  return (
    <button
      type="button"
      aria-expanded={false}
      onClick={onOpen}
      className="block w-full cursor-pointer px-3.5 py-3 text-left text-body text-[var(--cad-ink)]"
    >
      {thread.messages.slice(0, 1).map((message) => (
        <span key={message.id} className="block">
          <span className="flex items-start justify-between gap-2">
            <span className="font-semibold">{commentAuthorName(message.author)}</span>
            <ThreadSignals thread={thread} />
          </span>
          <span className="cad-comment-clamp-2">{message.body}</span>
        </span>
      ))}
      {replyCount > 0 ? (
        <span className="mt-1 block text-small font-medium text-[var(--cad-blue-ink)]">
          {counted(replyCount, 'reply', 'replies')}
        </span>
      ) : null}
    </button>
  )
}

/** @riviere-role ui-component */
export function CommentThreadPlate({
  thread,
  selected,
  expanded,
  busy,
  onOpen,
  onClose,
  onRevealPassage,
  onReply,
  onResolve,
  onReopen,
  onPlateResized,
}: Readonly<CommentThreadPlateProps>): ReactElement {
  const [replyBody, setReplyBody] = useState('')
  const [fullSizeOpen, setFullSizeOpen] = useState(false)
  const [plateElement, setPlateElement] = useState<HTMLElement | null>(null)
  const [reportedHeight, setReportedHeight] = useState<number | undefined>(undefined)
  const replyText = replyBody.trim()
  const canReply = !busy && replyText.length > 0
  const isResolved = thread.status === 'resolved'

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

  function renderReplyForm(): ReactElement {
    return (
      <form className="space-y-2.5" onSubmit={handleSubmit}>
        <CommentComposer
          label="Your reply"
          value={replyBody}
          placeholder="Write a reply"
          onSubmit={submitReply}
          onValueChange={setReplyBody}
        />
        <div className="flex items-center gap-2">
          <Button type="submit" size="sm" variant="primary" disabled={!canReply}>
            Reply
          </Button>
          <Button
            size="sm"
            disabled={busy}
            onClick={() => {
              void (isResolved ? onReopen() : onResolve())
            }}
          >
            {isResolved ? 'Open again' : 'Resolve'}
          </Button>
        </div>
      </form>
    )
  }

  return (
    <article
      ref={setPlateElement}
      aria-label={`Comment on “${thread.anchor.quote}”`}
      data-testid={`thread-card-${thread.id}`}
      data-comment-active={selected ? 'true' : 'false'}
      className={`cad-comment-plate ${selected ? 'cad-comment-plate-active' : ''}`}
    >
      {expanded ? (
        <>
          <div className="flex min-h-11 items-center justify-between gap-2 border-b border-[var(--cad-line)] py-1.5 pr-2 pl-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-body font-semibold text-[var(--cad-ink)]">Comment</h3>
              <ThreadSignals thread={thread} />
            </div>
            <div className="flex shrink-0">
              {thread.anchorState === 'detached' ? null : (
                <PlateAction
                  label="Show the passage"
                  icon={<LocateFixed size={15} />}
                  onClick={onRevealPassage}
                />
              )}
              <PlateAction
                label="Open in full size"
                icon={<Maximize2 size={15} />}
                onClick={() => {
                  setFullSizeOpen(true)
                }}
              />
              <PlateAction
                label="Close the comment"
                icon={<ChevronUp size={15} />}
                onClick={onClose}
              />
            </div>
          </div>
          <div className="space-y-3 px-3.5 py-3">
            <blockquote className="cad-comment-clamp-2 border-l-2 border-[var(--cad-line)] pl-2.5 text-small text-[var(--cad-ink-2)]">
              {thread.anchor.quote}
            </blockquote>
            {thread.messages.map((message) => (
              <CommentMessage
                key={message.id}
                message={message}
                shortened
                onResized={onPlateResized}
              />
            ))}
            {renderReplyForm()}
          </div>
        </>
      ) : (
        <ClosedPlate thread={thread} onOpen={onOpen} />
      )}

      <Modal
        open={fullSizeOpen}
        onOpenChange={setFullSizeOpen}
        title="Comment"
        description={`On the passage “${thread.anchor.quote}”`}
      >
        <div className="space-y-5">
          <div className="space-y-4">
            {thread.messages.map((message) => (
              <CommentMessage
                key={message.id}
                message={message}
                shortened={false}
                onResized={onPlateResized}
              />
            ))}
          </div>
          {renderReplyForm()}
        </div>
      </Modal>
    </article>
  )
}
