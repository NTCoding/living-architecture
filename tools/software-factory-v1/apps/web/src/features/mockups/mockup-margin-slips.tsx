import type { ReactElement } from 'react'
import {
  ThreadBody,
  ThreadCounts,
  ThreadIdLabel,
} from './mockup-margin-shared'
import type { MockupThread } from './mockup-thread-card'
import { MockupDocumentColumn } from './mockup-written-document'

function SlipPunches(): ReactElement {
  return (
    <span aria-hidden="true" className="flex items-center gap-1.5">
      <span className="inline-block h-[7px] w-[7px] rounded-cad border border-[var(--cad-slip-line)]" />
      <span className="inline-block h-[7px] w-[7px] rounded-cad border border-[var(--cad-slip-line)]" />
    </span>
  )
}

/** @riviere-role ui-component */
export function SlipsMargin({
  threads,
  onOpenThread,
}: Readonly<{
  readonly threads: readonly MockupThread[]
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <div className="flex items-stretch gap-4">
      <MockupDocumentColumn />
      <aside aria-label="Comments on this page" className="w-[400px] shrink-0 self-stretch">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <ThreadCounts threads={threads} />
          <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
            Works orders
          </span>
        </div>
        <div className="space-y-3">
          {threads.map((thread) => (
            <article
              key={thread.id}
              className="cad-margin-slip rounded-cad px-3.5 pt-2.5 pb-3"
            >
              <div className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--cad-slip-perforation)] pb-2">
                <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink)] uppercase">
                  {`Slip ${thread.id} · ${thread.status}`}
                </span>
                <SlipPunches />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-3">
                <ThreadIdLabel thread={thread} />
              </div>
              <ThreadBody thread={thread} face="sans" onOpenThread={onOpenThread} />
            </article>
          ))}
        </div>
      </aside>
    </div>
  )
}
