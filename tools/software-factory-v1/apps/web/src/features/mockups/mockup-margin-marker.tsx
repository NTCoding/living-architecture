import type { ReactElement } from 'react'
import { OpenThreadControl, ThreadReplyMeta, UnreadReplyBadge } from './mockup-margin-shared'
import type { MockupThread } from './mockup-thread-card'
import { MockupDocumentColumn, mockupPassageThreadId } from './mockup-written-document'

function markerOrdinal(threads: readonly MockupThread[], thread: MockupThread): number {
  return threads.indexOf(thread) + 1
}

function ThreadMarker({
  thread,
  ordinal,
  onOpenThread,
}: Readonly<{
  readonly thread: MockupThread
  readonly ordinal: number
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <button
      type="button"
      aria-label={`Open marker ${String(ordinal)} comment ${thread.id}`}
      onClick={() => {
        onOpenThread(thread.id)
      }}
      className="ml-1 inline-flex cursor-pointer items-center gap-1 rounded-cad border border-[var(--cad-blue)] bg-[var(--cad-glass-hi)] px-1 align-middle font-mono text-[9.5px] leading-none font-semibold text-[var(--cad-blue)]"
    >
      {String(ordinal)}
      {thread.unread === 0 ? null : (
        <span className="inline-block h-[5px] w-[5px] rounded-full bg-[var(--cad-blue)]" />
      )}
    </button>
  )
}

function PassageThreadCard({
  thread,
  ordinal,
  onOpenThread,
}: Readonly<{
  readonly thread: MockupThread
  readonly ordinal: number
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <div className="mt-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] p-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-[var(--cad-line-soft)] pb-1.5">
        <span className="font-mono text-[9.5px] tracking-[0.16em] text-[var(--cad-ink-2)] uppercase">
          {`Marker ${String(ordinal)} · ${thread.status}`}
        </span>
        {thread.unread === 0 ? null : <UnreadReplyBadge unread={thread.unread} />}
      </div>
      <div className="font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
        You
      </div>
      <p className="m-0 text-[12.5px] leading-relaxed text-[var(--cad-ink)]">{thread.you}</p>
      <p className="m-0 mt-1.5 font-mono text-[10px] leading-relaxed text-[var(--cad-ink-3)]">
        {`“${thread.quote}”`}
      </p>
      <div className="mt-1.5 flex justify-end">
        <OpenThreadControl thread={thread} onOpenThread={onOpenThread} />
      </div>
    </div>
  )
}

/** @riviere-role ui-component */
export function MarkerMargin({
  threads,
  onOpenThread,
}: Readonly<{
  readonly threads: readonly MockupThread[]
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  const problemThread = threads.find((thread) => thread.id === mockupPassageThreadId('problem'))
  const maintainerThread = threads.find(
    (thread) => thread.id === mockupPassageThreadId('maintainer'),
  )
  return (
    <div className="flex items-stretch gap-3">
      <MockupDocumentColumn
        maintainerMarker={
          maintainerThread === undefined ? undefined : (
            <ThreadMarker
              thread={maintainerThread}
              ordinal={markerOrdinal(threads, maintainerThread)}
              onOpenThread={onOpenThread}
            />
          )
        }
        problemMarker={
          problemThread === undefined ? undefined : (
            <ThreadMarker
              thread={problemThread}
              ordinal={markerOrdinal(threads, problemThread)}
              onOpenThread={onOpenThread}
            />
          )
        }
        afterProblemPassage={
          problemThread === undefined ? undefined : (
            <PassageThreadCard
              thread={problemThread}
              ordinal={markerOrdinal(threads, problemThread)}
              onOpenThread={onOpenThread}
            />
          )
        }
      />
      <aside aria-label="Comments on this page" className="w-[320px] shrink-0 self-stretch">
        <div className="mb-2 border-b border-[var(--cad-line)] pb-1.5 font-mono text-[10px] tracking-wider text-[var(--cad-ink-2)] uppercase">
          Markers on this page
        </div>
        <div className="space-y-1.5">
          {threads.map((thread, index) => (
            <div
              key={thread.id}
              className="flex items-center justify-between gap-2 rounded-cad border border-[var(--cad-line)] px-2 py-1.5"
            >
              <span className="flex items-center gap-2 font-mono text-[10px] text-[var(--cad-ink-2)]">
                <span className="grid h-[16px] w-[16px] place-items-center rounded-cad border border-[var(--cad-blue)] font-semibold text-[var(--cad-blue)]">
                  {String(index + 1)}
                </span>
                {thread.status}
              </span>
              {thread.unread > 0 ? (
                <UnreadReplyBadge unread={thread.unread} />
              ) : (
                <ThreadReplyMeta thread={thread} />
              )}
            </div>
          ))}
        </div>
      </aside>
    </div>
  )
}
