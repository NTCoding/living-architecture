import type {
  CommentThreadSnapshot,
  PlanningDocumentType,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { ChevronRight } from 'lucide-react'
import { Fragment, useState, type ReactElement, type SyntheticEvent } from 'react'
import { Button, Modal } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface CommentThreadsMarginProps {
  readonly docType: PlanningDocumentType
  readonly threads: readonly CommentThreadSnapshot[]
  readonly selectedThreadId: string | undefined
  readonly draftAnchor: TextPassageAnchor | undefined
  readonly busy: boolean
  readonly onSelectThread: (threadId: string) => void
  readonly onCreateThread: (body: string) => Promise<void>
  readonly onCancelDraftThread: () => void
  readonly onReplyThread: (threadId: string, body: string) => Promise<void>
  readonly onResolveThread: (threadId: string) => Promise<void>
  readonly onReopenThread: (threadId: string) => Promise<void>
  readonly onCollapse: () => void
}

interface ThreadItemProps {
  readonly thread: CommentThreadSnapshot
  readonly selected: boolean
  readonly busy: boolean
  readonly onSelect: () => void
  readonly onReply: (body: string) => Promise<void>
  readonly onResolve: () => Promise<void>
  readonly onReopen: () => Promise<void>
}

function renderThreadStatusTag(isDetached: boolean, isResolved: boolean): ReactElement | null {
  if (isDetached) {
    return <span className="font-semibold text-[var(--cad-amber-ink)]">DETACHED</span>
  }
  if (isResolved) {
    return <span className="font-semibold text-[var(--cad-teal-ink)]">RESOLVED</span>
  }
  return null
}

function ThreadItem({
  thread,
  selected,
  busy,
  onSelect,
  onReply,
  onResolve,
  onReopen,
}: Readonly<ThreadItemProps>): ReactElement {
  const [replyBody, setReplyBody] = useState('')
  const [expanded, setExpanded] = useState(false)
  const isDetached = thread.anchorState === 'detached'
  const isResolved = thread.status === 'resolved'
  const borderClass = selected ? 'ring-1 ring-[var(--cad-blue)] border-[var(--cad-blue)]' : 'border-white/95'

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault()
    const trimmed = replyBody.trim()
    if (trimmed.length === 0 || busy) {
      return
    }
    void onReply(trimmed).then(() => {
      setReplyBody('')
    })
  }

  return (
    <div
      data-testid={`thread-card-${thread.id}`}
      onClick={onSelect}
      className={`rounded-cad border bg-[var(--cad-glass-hi)] p-3 text-[12px] shadow-xs ${borderClass}`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2 font-mono text-[10.5px]">
        <span className="font-semibold text-[var(--cad-blue-ink)]">THREAD // {thread.id}</span>
        <span className="flex items-center gap-2">
          {renderThreadStatusTag(isDetached, isResolved)}
          <button
            type="button"
            aria-label={`Open ${thread.id} full size`}
            onClick={(event) => {
              event.stopPropagation()
              setExpanded(true)
            }}
            className="cursor-pointer rounded-cad border border-[var(--cad-line)] px-1.5 py-0.5 text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue-ink)]"
          >
            OPEN
          </button>
        </span>
      </div>

      <p className="mb-2 border-l-2 border-[var(--cad-blue)]/40 pl-2 text-[11px] leading-snug text-[var(--cad-ink)]">
        {thread.anchor.quote}
      </p>

      <div className="mb-2.5 space-y-1.5">
        {thread.messages.map((message) => (
          <p key={message.id} className="leading-snug whitespace-pre-wrap text-[var(--cad-ink)]">
            <b className="mr-1 capitalize">
              {message.author === 'agent' ? 'Agent:' : 'Nick:'}
            </b>
            {message.body}
          </p>
        ))}
      </div>

      <form
        className="space-y-1.5"
        onClick={(event) => {
          event.stopPropagation()
        }}
        onSubmit={handleSubmit}
      >
        <input
          type="text"
          aria-label={`Reply to ${thread.id}`}
          value={replyBody}
          onChange={(event) => {
            setReplyBody(event.target.value)
          }}
          placeholder="Reply in thread…"
          className="w-full rounded-cad border border-[var(--cad-line)] bg-white px-2 py-1 text-[11px] text-[var(--cad-ink)] outline-none focus:border-[var(--cad-blue)]"
        />
        <div className="flex items-center gap-1.5">
          <Button type="submit" size="sm" variant="secondary" disabled={busy}>
            Reply
          </Button>
          {isResolved ? (
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={busy}
              onClick={() => {
                void onReopen()
              }}
            >
              Reopen
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={busy}
              onClick={() => {
                void onResolve()
              }}
            >
              Resolve
            </Button>
          )}
        </div>
      </form>

      <Modal
        open={expanded}
        onOpenChange={setExpanded}
        title={`Thread ${thread.id}`}
        description={`On the passage "${thread.anchor.quote}"`}
      >
        <div className="space-y-2">
          <div className="space-y-2 rounded-cad border border-[var(--cad-line)] bg-white p-3">
            {thread.messages.map((message) => (
              <p
                key={message.id}
                className="m-0 text-[12.5px] leading-relaxed whitespace-pre-wrap text-[var(--cad-ink)]"
              >
                <b className="mr-1 capitalize">
                  {message.author === 'agent' ? 'Agent:' : 'Nick:'}
                </b>
                {message.body}
              </p>
            ))}
          </div>
          <textarea
            aria-label={`Reply to ${thread.id} full size`}
            value={replyBody}
            onChange={(event) => {
              setReplyBody(event.target.value)
            }}
            rows={5}
            placeholder="Reply. The box holds a long answer."
            className="w-full rounded-cad border border-[var(--cad-line)] bg-white px-2 py-1.5 text-[12.5px] text-[var(--cad-ink)] outline-none focus:border-[var(--cad-blue)]"
          />
          <div className="flex items-center justify-end gap-2">
            {isResolved ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  void onReopen()
                }}
              >
                Reopen
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  void onResolve()
                }}
              >
                Resolve
              </Button>
            )}
            <Button
              size="sm"
              variant="primary"
              disabled={busy || replyBody.trim().length === 0}
              onClick={() => {
                void onReply(replyBody).then(() => {
                  setReplyBody('')
                })
              }}
            >
              Reply
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

/** @riviere-role ui-component */
export function CommentThreadsMargin({
  docType,
  threads,
  selectedThreadId,
  draftAnchor,
  busy,
  onSelectThread,
  onCreateThread,
  onCancelDraftThread,
  onReplyThread,
  onResolveThread,
  onReopenThread,
  onCollapse,
}: Readonly<CommentThreadsMarginProps>): ReactElement {
  const [newThreadBody, setNewThreadBody] = useState('')
  const docThreads = threads.filter((thread) => thread.docType === docType)

  function handleCreateSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault()
    const trimmed = newThreadBody.trim()
    if (trimmed.length === 0 || busy) {
      return
    }
    void onCreateThread(trimmed).then(() => {
      setNewThreadBody('')
    })
  }

  return (
    <aside className="w-[256px] shrink-0 space-y-2.5" aria-label="Document margin threads">
      <div className="flex h-9 items-center justify-between rounded-cad border border-white/95 bg-[var(--cad-glass-hi)] pr-2 pl-3 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase shadow-xs">
        <span>Threads ({String(docThreads.length)})</span>
        <button
          type="button"
          onClick={onCollapse}
          aria-label="Collapse threads panel"
          title="Hide threads"
          className="grid h-[22px] w-[22px] cursor-pointer place-items-center rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue-ink)]"
        >
          <ChevronRight size={13} />
        </button>
      </div>

      {draftAnchor === undefined ? (
        <Fragment />
      ) : (
        <div className="rounded-cad border border-[var(--cad-blue)]/40 bg-[var(--cad-glass-hi)] p-3 text-[12px] shadow-xs">
          <div className="mb-1.5 font-mono text-[10.5px] font-semibold text-[var(--cad-blue-ink)]">
            NEW THREAD · § {draftAnchor.headingPath}
          </div>
          <blockquote className="mb-2 border-l-2 border-[var(--cad-blue)]/40 pl-2 text-[11px] text-[var(--cad-ink)]">
            {draftAnchor.quote}
          </blockquote>
          <form className="space-y-2" onSubmit={handleCreateSubmit}>
            <textarea
              aria-label="New comment body"
              rows={3}
              value={newThreadBody}
              onChange={(event) => {
                setNewThreadBody(event.target.value)
              }}
              placeholder="Write comment for inline thread…"
              className="w-full rounded-cad border border-[var(--cad-line)] bg-white p-2 text-[11px] text-[var(--cad-ink)] outline-none focus:border-[var(--cad-blue)]"
            />
            <div className="flex items-center justify-end gap-1.5">
              <Button type="button" size="sm" variant="ghost" onClick={onCancelDraftThread}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary" disabled={busy}>
                Create Thread
              </Button>
            </div>
          </form>
        </div>
      )}

      {docThreads.length === 0 ? (
        <Fragment />
      ) : (
        <div className="space-y-2.5">
          {docThreads.map((thread) => (
            <ThreadItem
              key={thread.id}
              thread={thread}
              selected={thread.id === selectedThreadId}
              busy={busy}
              onSelect={() => {
                onSelectThread(thread.id)
              }}
              onReply={(body) => onReplyThread(thread.id, body)}
              onResolve={() => onResolveThread(thread.id)}
              onReopen={() => onReopenThread(thread.id)}
            />
          ))}
        </div>
      )}
    </aside>
  )
}
