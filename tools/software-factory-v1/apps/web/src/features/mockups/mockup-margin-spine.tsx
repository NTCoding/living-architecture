import type { ReactElement } from 'react'
import { ThreadFoot, ThreadStatusLabel } from './mockup-margin-shared'
import type { MockupThread } from './mockup-thread-card'
import { MockupDocumentColumn } from './mockup-written-document'

/** @riviere-role ui-component */
export function SpineMargin({
  threads,
  onOpenThread,
}: Readonly<{
  readonly threads: readonly MockupThread[]
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  const openCount = threads.filter((thread) => thread.status === 'open').length
  return (
    <div className="flex items-stretch gap-3">
      <MockupDocumentColumn />
      <div className="flex w-[344px] shrink-0 items-stretch">
        <div className="min-w-0 flex-1 space-y-2">
          {threads.map((thread) => (
            <article
              key={thread.id}
              className={`relative rounded-cad bg-[var(--cad-glass-hi)] p-2.5 ${
                thread.status === 'resolved' ? 'opacity-70' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className="absolute top-3 -right-[4px] h-[8px] w-[4px] bg-[var(--cad-navy)]"
              />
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
        <aside
          aria-label="Comments on this page"
          className="flex w-[30px] shrink-0 flex-col items-center justify-between rounded-cad bg-[var(--cad-navy)] py-2"
        >
          <span className="font-mono text-[10px] font-semibold text-[var(--cad-navy-fg)]">
            {String(threads.length)}
          </span>
          <span className="[writing-mode:vertical-rl] font-mono text-[9px] tracking-[0.24em] text-[var(--cad-navy-muted)] uppercase">
            {`Comments · ${String(openCount)} open`}
          </span>
          <span className="font-mono text-[11px] text-[var(--cad-navy-muted)]">‹</span>
        </aside>
      </div>
    </div>
  )
}
