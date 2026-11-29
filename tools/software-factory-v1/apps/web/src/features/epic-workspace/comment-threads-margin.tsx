import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentType,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { Fragment, useState, type ReactElement, type SyntheticEvent } from 'react'
import { Button, CadCard, EmptyState, GlassPanel } from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'

/** @riviere-role ui-component */
export interface CommentThreadsMarginProps {
  readonly docType: PlanningDocumentType
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly selectedThreadId: string | undefined
  readonly draftAnchor: TextPassageAnchor | undefined
  readonly busy: boolean
  readonly onSelectThread: (threadId: string) => void
  readonly onCreateThread: (body: string) => Promise<void>
  readonly onCancelDraftThread: () => void
  readonly onReplyThread: (threadId: string, body: string) => Promise<void>
  readonly onResolveThread: (threadId: string) => Promise<void>
  readonly onReopenThread: (threadId: string) => Promise<void>
  readonly onAcknowledgeEdit: (noticeId: string) => Promise<void>
}

interface ThreadCardProps {
  readonly thread: CommentThreadSnapshot
  readonly selected: boolean
  readonly busy: boolean
  readonly onSelect: () => void
  readonly onReply: (body: string) => Promise<void>
  readonly onResolve: () => Promise<void>
  readonly onReopen: () => Promise<void>
}

function resolveThreadStatusLabel(isDetached: boolean, isResolved: boolean): string {
  const resolutionLabel = isResolved ? 'RESOLVED' : 'OPEN'
  if (isDetached) {
    return `DETACHED · ${resolutionLabel}`
  }
  return resolutionLabel
}

function resolveThreadStatusTone(isDetached: boolean, isResolved: boolean): SignalTone {
  if (isDetached) {
    return 'amber'
  }
  if (isResolved) {
    return 'teal'
  }
  return 'cobalt'
}

function ThreadCard({
  thread,
  selected,
  busy,
  onSelect,
  onReply,
  onResolve,
  onReopen,
}: Readonly<ThreadCardProps>): ReactElement {
  const [replyBody, setReplyBody] = useState('')
  const isDetached = thread.anchorState === 'detached'
  const isResolved = thread.status === 'resolved'
  const statusLabel = resolveThreadStatusLabel(isDetached, isResolved)
  const statusTone = resolveThreadStatusTone(isDetached, isResolved)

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
    <div className={selected ? 'rounded-cad ring-2 ring-[var(--cad-blue)]' : undefined}>
      <CadCard
        code={thread.id}
        statusLabel={statusLabel}
        statusTone={statusTone}
        testId={`thread-card-${thread.id}`}
      >
        <div className="space-y-2.5">
          <div className="flex justify-end">
            <Button type="button" size="sm" variant="ghost" onClick={onSelect}>
              {selected ? 'Selected Thread' : 'Open Thread'}
            </Button>
          </div>
          <div className="rounded-cad border border-[var(--cad-line)] bg-white/80 p-2">
            <div className="font-[var(--cad-font-mono)] text-[9px] font-semibold text-[var(--cad-ink-3)]">
              § {thread.anchor.headingPath}
            </div>
            <p className="mt-1 text-[11px] leading-snug text-[var(--cad-ink-2)]">
              <span>{thread.anchor.prefix}</span>
              <mark
                className={
                  isDetached
                    ? 'bg-[var(--cad-amber)]/15 px-0.5 text-[var(--cad-ink)] underline'
                    : 'bg-[var(--cad-blue)]/10 px-0.5 text-[var(--cad-ink)] underline'
                }
              >
                {thread.anchor.quote}
              </mark>
              <span>{thread.anchor.suffix}</span>
            </p>
          </div>

          <div className="space-y-1.5">
            {thread.messages.map((message) => (
              <div key={message.id} className="rounded-cad bg-white/70 px-2 py-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2 font-[var(--cad-font-mono)] text-[9px]">
                  <span
                    className={
                      message.author === 'agent'
                        ? 'font-semibold text-[var(--cad-teal)] uppercase'
                        : 'font-semibold text-[var(--cad-blue)] uppercase'
                    }
                  >
                    {message.author}
                  </span>
                  <span className="text-[var(--cad-ink-3)]">{message.createdAt.slice(0, 10)}</span>
                </div>
                <p className="mt-0.5 whitespace-pre-wrap text-[var(--cad-ink)]">{message.body}</p>
              </div>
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
            <div className="flex items-center justify-between gap-2">
              <Button type="submit" size="sm" variant="secondary" disabled={busy}>
                Reply
              </Button>
              {isResolved ? (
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
              ) : (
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
              )}
            </div>
          </form>
        </div>
      </CadCard>
    </div>
  )
}

/** @riviere-role ui-component */
export function CommentThreadsMargin({
  docType,
  threads,
  agentEdits,
  selectedThreadId,
  draftAnchor,
  busy,
  onSelectThread,
  onCreateThread,
  onCancelDraftThread,
  onReplyThread,
  onResolveThread,
  onReopenThread,
  onAcknowledgeEdit,
}: Readonly<CommentThreadsMarginProps>): ReactElement {
  const [newThreadBody, setNewThreadBody] = useState('')
  const docThreads = threads.filter((thread) => thread.docType === docType)
  const inlineThreads = docThreads.filter((thread) => thread.anchorState === 'attached')
  const detachedThreads = docThreads.filter((thread) => thread.anchorState === 'detached')
  const unreadEdits = agentEdits.filter((notice) => !notice.acknowledged)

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
    <aside className="space-y-4" aria-label="Document margin threads and agent notices">
      {draftAnchor === undefined ? (
        <Fragment />
      ) : (
        <CadCard
          code="NEW INLINE THREAD"
          statusLabel={`§ ${draftAnchor.headingPath}`}
          statusTone="cobalt"
        >
          <div className="space-y-2">
            <blockquote className="rounded-cad border border-[var(--cad-blue)]/25 bg-[var(--cad-blue)]/5 p-2 text-[11px] text-[var(--cad-ink)]">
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
              <div className="flex items-center justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={onCancelDraftThread}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" variant="primary" disabled={busy}>
                  Create Thread
                </Button>
              </div>
            </form>
          </div>
        </CadCard>
      )}

      {unreadEdits.length === 0 ? (
        <Fragment />
      ) : (
        <section className="space-y-2" aria-label="Agent edit notices">
          <div className="flex items-center justify-between font-[var(--cad-font-mono)] text-[10px] font-semibold text-[var(--cad-teal)] uppercase">
            <span>Agent Edit Notices</span>
            <span>{String(unreadEdits.length)} unread</span>
          </div>
          {unreadEdits.map((notice) => (
            <CadCard
              key={notice.id}
              code={notice.id}
              statusLabel={notice.kind === 'applied' ? 'Agent edit applied' : 'Agent edit proposed'}
              statusTone="teal"
              footerLeft={notice.docType}
              footerRight={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    void onAcknowledgeEdit(notice.id)
                  }}
                >
                  Acknowledge
                </Button>
              }
            >
              <p className="text-[11.5px] leading-snug text-[var(--cad-ink)]">{notice.summary}</p>
            </CadCard>
          ))}
        </section>
      )}

      <section className="space-y-2" aria-label="Inline threads">
        <div className="flex items-center justify-between font-[var(--cad-font-mono)] text-[10px] font-semibold text-[var(--cad-ink-2)] uppercase">
          <span>Inline Threads</span>
          <span>{String(inlineThreads.length)}</span>
        </div>
        {inlineThreads.length === 0 ? (
          <EmptyState
            title="No inline threads"
            description="Select text in the document and click + Comment to start a passage thread."
          />
        ) : (
          <div className="space-y-2">
            {inlineThreads.map((thread) => (
              <ThreadCard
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
      </section>

      <section className="space-y-2" aria-label="Detached threads">
        <div className="flex items-center justify-between font-[var(--cad-font-mono)] text-[10px] font-semibold text-[var(--cad-amber)] uppercase">
          <span>Detached threads</span>
          <span>{String(detachedThreads.length)}</span>
        </div>
        {detachedThreads.length === 0 ? (
          <GlassPanel padding="sm">
            <div className="font-[var(--cad-font-mono)] text-[10px] text-[var(--cad-ink-3)]">
              No detached threads on this document.
            </div>
          </GlassPanel>
        ) : (
          <div className="space-y-2">
            {detachedThreads.map((thread) => (
              <ThreadCard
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
      </section>
    </aside>
  )
}
