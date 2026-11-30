import type { ReactElement } from 'react'
import {
  ThreadBody,
  ThreadIdLabel,
  ThreadReplyMeta,
  ThreadStatusLabel,
  UnreadReplyBadge,
} from './mockup-margin-shared'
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
      className="mx-1 inline-flex cursor-pointer items-center gap-1 rounded-cad border border-[var(--cad-ink-2)] bg-[var(--cad-glass-hi)] px-1.5 py-px align-middle font-mono text-[10.5px] leading-none font-semibold text-[var(--cad-ink)]"
    >
      {String(ordinal)}
      {thread.unread === 0 ? null : (
        <span className="inline-block h-[5px] w-[5px] rounded-cad bg-[var(--cad-blue-ink)]" />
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
    <div className="mt-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-3 border-b border-[var(--cad-line-soft)] pb-2">
        <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink)] uppercase">
          {`Marker ${String(ordinal)} · ${thread.status}`}
        </span>
        <ThreadIdLabel thread={thread} />
      </div>
      <ThreadBody thread={thread} face="sans" onOpenThread={onOpenThread} />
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
    <div className="flex items-stretch gap-4">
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
      <aside
        aria-label="Comments on this page"
        className="w-[340px] shrink-0 self-stretch px-3 py-2"
      >
        <div className="border-b border-[var(--cad-line)] pb-2 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink)] uppercase">
          Markers on this page
        </div>
        <div>
          {threads.map((thread, index) => (
            <div
              key={thread.id}
              className="flex items-center justify-between gap-2 border-b border-[var(--cad-line)] py-2.5 last:border-b-0"
            >
              <span className="flex items-center gap-2">
                <span className="grid h-[18px] w-[18px] place-items-center rounded-cad border border-[var(--cad-ink-2)] font-mono text-[10.5px] font-semibold text-[var(--cad-ink)]">
                  {String(index + 1)}
                </span>
                <ThreadStatusLabel thread={thread} />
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
