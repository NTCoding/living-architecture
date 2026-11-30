import type { ReactElement } from 'react'
import { ThreadCounts, ThreadFoot, ThreadStatusLabel } from './mockup-margin-shared'
import type { MockupThread } from './mockup-thread-card'
import { MockupDocumentColumn } from './mockup-written-document'

/** @riviere-role ui-component */
export function DraftingLayerMargin({
  threads,
  onOpenThread,
}: Readonly<{
  readonly threads: readonly MockupThread[]
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <div className="flex items-stretch gap-3">
      <MockupDocumentColumn />
      <aside
        aria-label="Comments on this page"
        className="cad-margin-band w-[340px] shrink-0 self-stretch rounded-cad px-3 py-2.5"
      >
        <div className="flex items-center justify-between gap-3 pb-1">
          <span className="font-mono text-[9.5px] tracking-[0.16em] text-[var(--cad-ink-3)] uppercase">
            Layer 02
          </span>
          <ThreadCounts threads={threads} />
        </div>
        {threads.map((thread) => (
          <article
            key={thread.id}
            className={`mt-2.5 border-t border-[var(--cad-band-line)] pt-2.5 ${
              thread.status === 'resolved' ? 'opacity-70' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <span className="font-mono text-[9.5px] tracking-[0.16em] text-[var(--cad-ink-3)] uppercase">
                {`${thread.id} · you`}
              </span>
              <ThreadStatusLabel thread={thread} />
            </div>
            <p className="m-0 mt-1.5 text-[12.5px] leading-relaxed text-[var(--cad-ink)]">
              {thread.you}
            </p>
            <p className="m-0 mt-2 font-mono text-[10px] leading-relaxed text-[var(--cad-ink-3)]">
              {`“${thread.quote}”`}
            </p>
            <ThreadFoot thread={thread} onOpenThread={onOpenThread} />
          </article>
        ))}
      </aside>
    </div>
  )
}
