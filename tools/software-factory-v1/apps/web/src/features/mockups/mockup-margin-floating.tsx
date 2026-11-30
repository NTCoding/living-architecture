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
export function FloatingMargin({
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
        <div className="cad-margin-float-card mb-3 flex items-center rounded-cad px-3.5 py-2">
          <ThreadCounts threads={threads} />
        </div>
        <div className="space-y-3">
          {threads.map((thread) => (
            <article key={thread.id} className="cad-margin-float-card rounded-cad px-3.5 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <ThreadIdLabel thread={thread} />
                <ThreadStatusLabel thread={thread} />
              </div>
              <ThreadBody thread={thread} face="sans" onOpenThread={onOpenThread} />
            </article>
          ))}
        </div>
      </aside>
    </div>
  )
}
