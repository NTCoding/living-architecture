import type { ReactElement } from 'react'
import { ThreadCounts, ThreadFoot } from './mockup-margin-shared'
import type { MockupThread } from './mockup-thread-card'
import { MockupDocumentColumn } from './mockup-written-document'

/** @riviere-role ui-component */
export function SlipsMargin({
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
        </div>
        <div className="space-y-3">
          {threads.map((thread) => (
            <article
              key={thread.id}
              className={`cad-margin-slip rounded-cad px-3 py-2.5 ${
                thread.status === 'resolved' ? 'opacity-75' : ''
              }`}
            >
              <div className="mb-2 flex items-center justify-between gap-2 border-b border-dashed border-[var(--cad-slip-perforation)] pb-1.5">
                <span className="font-mono text-[9.5px] tracking-[0.16em] text-[var(--cad-ink-2)] uppercase">
                  {`Slip ${thread.id} · ${thread.status}`}
                </span>
                <span aria-hidden="true" className="flex items-center gap-1.5">
                  <span className="inline-block h-[7px] w-[7px] rounded-full border border-[var(--cad-slip-line)]" />
                  <span className="inline-block h-[7px] w-[7px] rounded-full border border-[var(--cad-slip-line)]" />
                </span>
              </div>
              <div className="font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
                You
              </div>
              <p className="m-0 text-[12.5px] leading-relaxed text-[var(--cad-ink)]">{thread.you}</p>
              <p className="m-0 mt-1.5 font-mono text-[10px] leading-relaxed text-[var(--cad-ink-2)]">
                {`On “${thread.quote}”`}
              </p>
              <ThreadFoot thread={thread} onOpenThread={onOpenThread} />
            </article>
          ))}
        </div>
      </aside>
    </div>
  )
}
