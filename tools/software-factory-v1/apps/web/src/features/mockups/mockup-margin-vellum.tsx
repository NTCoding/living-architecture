import type { ReactElement } from 'react'
import {
  ThreadBody,
  ThreadCounts,
  ThreadIdLabel,
  ThreadStatusLabel,
} from './mockup-margin-shared'
import type { MockupThread } from './mockup-thread-card'
import { MockupDocumentColumn } from './mockup-written-document'

/** @riviere-role ui-component */
export function VellumMargin({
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
        className="cad-margin-vellum w-[400px] shrink-0 self-stretch rounded-cad border-l border-[var(--cad-vellum-line)] px-4 py-3.5"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--cad-vellum-line)] pb-2.5">
          <ThreadCounts threads={threads} />
          <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
            Sheet 2
          </span>
        </div>
        <ol className="m-0 list-none p-0">
          {threads.map((thread) => (
            <li
              key={thread.id}
              className="border-b border-[var(--cad-vellum-line)] py-3 last:border-b-0 last:pb-0"
            >
              <div className="flex items-baseline justify-between gap-3">
                <ThreadIdLabel thread={thread} />
                <ThreadStatusLabel thread={thread} />
              </div>
              <ThreadBody thread={thread} face="head" onOpenThread={onOpenThread} />
            </li>
          ))}
        </ol>
      </aside>
    </div>
  )
}
