import type { ReactElement } from 'react'
import { ThreadCounts, ThreadFoot, ThreadStatusLabel } from './mockup-margin-shared'
import type { MockupThread } from './mockup-thread-card'
import { MockupDocumentColumn } from './mockup-written-document'

/** @riviere-role ui-component */
export function FloatingMargin({
  threads,
  onOpenThread,
}: Readonly<{
  readonly threads: readonly MockupThread[]
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <div className="flex items-stretch gap-3">
      <MockupDocumentColumn />
      <aside aria-label="Comments on this page" className="w-[340px] shrink-0 self-stretch">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <ThreadCounts threads={threads} />
          <span className="font-mono text-[11px] text-[var(--cad-ink-3)]">›</span>
        </div>
        <div className="space-y-3">
          {threads.map((thread) => (
            <article
              key={thread.id}
              className={`cad-margin-float-card rounded-cad p-3 ${
                thread.status === 'resolved' ? 'opacity-75' : ''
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
        </div>
      </aside>
    </div>
  )
}
