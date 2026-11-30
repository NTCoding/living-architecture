import type { ReactElement } from 'react'
import {
  ThreadCounts,
  ThreadFoot,
  ThreadMessage,
  ThreadPassageQuote,
  ThreadStatusLabel,
} from './mockup-margin-shared'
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
    <div className="flex items-stretch gap-4">
      <MockupDocumentColumn />
      <aside
        aria-label="Comments on this page"
        className="cad-margin-band w-[400px] shrink-0 self-stretch rounded-cad px-4 py-3.5"
      >
        <div className="flex items-center justify-between gap-3 pb-2.5">
          <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink)] uppercase">
            Layer 02
          </span>
          <ThreadCounts threads={threads} />
        </div>
        {threads.map((thread, index) => (
          <article
            key={thread.id}
            className="border-t border-[var(--cad-band-line)] py-3 last:pb-0"
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
                {`02.${String(index + 1)}`}
              </span>
              <ThreadStatusLabel thread={thread} />
            </div>
            <ThreadPassageQuote thread={thread} />
            <ThreadMessage thread={thread} face="head" />
            <ThreadFoot thread={thread} onOpenThread={onOpenThread} />
          </article>
        ))}
      </aside>
    </div>
  )
}
