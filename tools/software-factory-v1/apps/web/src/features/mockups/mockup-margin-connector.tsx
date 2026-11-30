import { useLayoutEffect, useRef, useState, type ReactElement, type RefObject } from 'react'
import { ThreadCounts, ThreadFoot, ThreadStatusLabel } from './mockup-margin-shared'
import type { MockupThread } from './mockup-thread-card'
import { MockupDocumentColumn } from './mockup-written-document'

const CARD_ANCHOR_INSET = 10
const ELBOW_INSET = 14
const NODE_SIZE = 4
const PASSAGE_NODE_OFFSET = 4
const THREAD_ANCHOR_ATTRIBUTE = 'data-thread-anchor'
const DOCUMENT_COLUMN_SELECTOR = '[data-document-column]'

/** @riviere-role ui-state-hook */
export interface ConnectorPoint {
  readonly x: number
  readonly y: number
}

/** @riviere-role ui-state-hook */
export interface ConnectorLink {
  readonly threadId: string
  readonly cardPoint: ConnectorPoint
  readonly passagePoint: ConnectorPoint
  readonly elbowX: number
}

function measureConnectorLinks(
  row: HTMLElement,
  documentColumn: Element,
): readonly ConnectorLink[] {
  const rowRect = row.getBoundingClientRect()
  const elbowX = documentColumn.getBoundingClientRect().right - rowRect.left + ELBOW_INSET
  return Array.from(row.querySelectorAll(`[${THREAD_ANCHOR_ATTRIBUTE}]`)).flatMap((card) => {
    const threadId = card.getAttribute(THREAD_ANCHOR_ATTRIBUTE)
    if (threadId === null) {
      return []
    }
    const passage = row.querySelector(`[data-passage-anchor="${threadId}"]`)
    if (passage === null) {
      return []
    }
    const cardRect = card.getBoundingClientRect()
    const passageRects = passage.getClientRects()
    const passageRect = passageRects[passageRects.length - 1] ?? passage.getBoundingClientRect()
    return [
      {
        threadId,
        cardPoint: {
          x: cardRect.left - rowRect.left,
          y: cardRect.top - rowRect.top + CARD_ANCHOR_INSET,
        },
        passagePoint: {
          x: passageRect.right - rowRect.left + PASSAGE_NODE_OFFSET,
          y: passageRect.top - rowRect.top + passageRect.height / 2,
        },
        elbowX,
      },
    ]
  })
}

function connectorPath(link: ConnectorLink): string {
  return `M ${String(link.cardPoint.x)} ${String(link.cardPoint.y)} H ${String(link.elbowX)} V ${String(link.passagePoint.y)} H ${String(link.passagePoint.x)}`
}

function ConnectorFigure({ link }: Readonly<{ readonly link: ConnectorLink }>): ReactElement {
  return (
    <g>
      <path className="cad-margin-connector-line" d={connectorPath(link)} />
      <rect
        className="cad-margin-connector-node"
        x={link.cardPoint.x - 1}
        y={link.cardPoint.y - NODE_SIZE / 2}
        width={NODE_SIZE}
        height={NODE_SIZE}
      />
      <rect
        className="cad-margin-connector-node"
        x={link.passagePoint.x - 1}
        y={link.passagePoint.y - NODE_SIZE / 2}
        width={NODE_SIZE}
        height={NODE_SIZE}
      />
    </g>
  )
}

/** @riviere-role ui-state-hook */
export function useConnectorLinks(rowRef: RefObject<HTMLDivElement | null>): readonly ConnectorLink[] {
  const [links, setLinks] = useState<readonly ConnectorLink[]>([])
  useLayoutEffect(() => {
    const row = rowRef.current
    if (row === null) {
      return
    }
    const documentColumn = row.querySelector(DOCUMENT_COLUMN_SELECTOR)
    if (documentColumn === null) {
      return
    }
    setLinks(measureConnectorLinks(row, documentColumn))
  }, [rowRef])
  return links
}

/** @riviere-role ui-component */
export function ConnectorMargin({
  threads,
  onOpenThread,
}: Readonly<{
  readonly threads: readonly MockupThread[]
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  const rowRef = useRef<HTMLDivElement | null>(null)
  const links = useConnectorLinks(rowRef)
  return (
    <div ref={rowRef} className="relative flex items-stretch gap-6">
      <MockupDocumentColumn />
      <aside aria-label="Comments on this page" className="w-[320px] shrink-0 self-stretch">
        <div className="mb-2 flex items-center justify-between gap-3 border-b border-[var(--cad-line)] pb-1.5">
          <ThreadCounts threads={threads} />
        </div>
        <div className="space-y-4">
          {threads.map((thread) => (
            <article
              key={thread.id}
              data-thread-anchor={thread.id}
              className={`border-t border-[var(--cad-line)] pt-2 pl-2 ${
                thread.status === 'resolved' ? 'opacity-70' : ''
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
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        width="100%"
        height="100%"
      >
        {links.map((link) => (
          <ConnectorFigure key={link.threadId} link={link} />
        ))}
      </svg>
    </div>
  )
}
