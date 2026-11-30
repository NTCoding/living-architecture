import type { ReactElement } from 'react'
import { ThreadBody } from './mockup-margin-shared'
import type { MockupThread } from './mockup-thread-card'
import { MockupDocumentColumn } from './mockup-written-document'

/** @riviere-role ui-component */
export function LogMargin({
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
      <aside
        aria-label="Comments on this page"
        className="w-[400px] shrink-0 self-stretch px-3 py-2"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--cad-line)] pb-2 font-mono text-[10.5px] tracking-wider uppercase">
          <span className="font-semibold text-[var(--cad-ink)]">comments.log</span>
          <span className="text-[var(--cad-ink-2)]">{`${String(openCount)} open`}</span>
        </div>
        {threads.map((thread) => (
          <article
            key={thread.id}
            className="border-b border-[var(--cad-line)] py-3 last:border-b-0"
          >
            <div className="flex items-baseline justify-between gap-2 font-mono text-[10.5px] tracking-wider uppercase">
              <span className="text-[var(--cad-ink)]">
                <span className="font-semibold text-[var(--cad-blue-ink)]">{'>'}</span>
                {` ${thread.id} ${thread.status}`}
              </span>
              <span className="text-[var(--cad-ink-2)]">{thread.lastReply.toLowerCase()}</span>
            </div>
            <ThreadBody thread={thread} face="mono" onOpenThread={onOpenThread} />
          </article>
        ))}
      </aside>
    </div>
  )
}
