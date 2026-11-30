import type { ReactElement } from 'react'
import { OpenThreadControl, UnreadReplyBadge } from './mockup-margin-shared'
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
    <div className="flex items-stretch gap-3">
      <MockupDocumentColumn />
      <aside aria-label="Comments on this page" className="w-[356px] shrink-0 self-stretch">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--cad-line)] pb-1.5 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          <span>comments.log</span>
          <span>{`${String(openCount)} open`}</span>
        </div>
        {threads.map((thread) => (
          <article
            key={thread.id}
            className={`border-b border-[var(--cad-line-soft)] py-2 font-mono text-[10.5px] leading-relaxed ${
              thread.status === 'resolved' ? 'opacity-70' : ''
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[var(--cad-ink-2)]">
                <span className="text-[var(--cad-blue)]">{'>'}</span>
                {` ${thread.id} ${thread.status}`}
              </span>
              {thread.unread > 0 ? (
                <UnreadReplyBadge unread={thread.unread} />
              ) : (
                <span className="text-[var(--cad-ink-3)]">seen</span>
              )}
            </div>
            <p className="m-0 mt-1 pl-3 text-[var(--cad-ink)]">{thread.you}</p>
            <p className="m-0 pl-3 text-[var(--cad-ink-3)]">{`on “${thread.quote}”`}</p>
            <div className="mt-1 flex justify-end">
              <OpenThreadControl thread={thread} onOpenThread={onOpenThread} />
            </div>
          </article>
        ))}
      </aside>
    </div>
  )
}
