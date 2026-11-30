import type { ReactElement } from 'react'
import {
  ThreadBody,
  ThreadIdLabel,
  ThreadStatusLabel,
} from './mockup-margin-shared'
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
    <div className="flex items-stretch gap-4">
      <MockupDocumentColumn />
      <div className="flex w-[400px] shrink-0 items-stretch">
        <div className="min-w-0 flex-1 space-y-2.5 px-3 py-2">
          {threads.map((thread) => (
            <article
              key={thread.id}
              className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3.5 py-3"
            >
              <div className="flex items-baseline justify-between gap-3">
                <ThreadIdLabel thread={thread} />
                <ThreadStatusLabel thread={thread} />
              </div>
              <ThreadBody thread={thread} face="sans" onOpenThread={onOpenThread} />
            </article>
          ))}
        </div>
        <aside
          aria-label="Comments on this page"
          className="flex w-[32px] shrink-0 flex-col items-center justify-between rounded-cad bg-[var(--cad-navy)] py-2.5"
        >
          <span className="font-mono text-[11px] font-semibold text-[var(--cad-navy-fg)]">
            {String(threads.length)}
          </span>
          <span className="[writing-mode:vertical-rl] font-mono text-[10.5px] tracking-[0.18em] text-[var(--cad-navy-muted)] uppercase">
            {`Comments · ${String(openCount)} open`}
          </span>
          <span className="font-mono text-[11px] text-[var(--cad-navy-fg)]">‹</span>
        </aside>
      </div>
    </div>
  )
}
