import {
  CommentThreadReading,
  type CommentThreadSnapshot,
  type PlanningDocumentType,
  type TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { ChevronRight } from 'lucide-react'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type SyntheticEvent,
} from 'react'
import { Button } from '../../design-system/primitives'
import { CalloutPlateFrame } from './callout-plate'
import { CommentThreadPlate } from './comment-thread-plate'
import {
  arePlateMeasurementsEqual,
  plateLayerHeight,
  plateTop,
  readPlateHeights,
  readPlateLayerTop,
  resolveAlignedPlateTops,
  revealInWorkspaceSeat,
  type AlignedPlatePlacement,
} from './passage-alignment'
import { resolveDocumentDiscussion } from './document-discussion'

const DRAFT_PLATE_ID = 'draft-thread'
const MARGIN_HEADER_GAP = 14

interface MarginLayout {
  readonly originTop: number
  readonly plateHeights: Readonly<Record<string, number>>
}

const UNMEASURED_LAYOUT: MarginLayout = { originTop: 0, plateHeights: {} }

function isSameLayout(left: MarginLayout, right: MarginLayout): boolean {
  return (
    left.originTop === right.originTop &&
    arePlateMeasurementsEqual(left.plateHeights, right.plateHeights)
  )
}

/** @riviere-role ui-component */
export interface CommentThreadsMarginProps {
  readonly docType: PlanningDocumentType
  readonly threads: readonly CommentThreadSnapshot[]
  readonly selectedThreadId: string | undefined
  readonly draftAnchor: TextPassageAnchor | undefined
  readonly passageTops: Readonly<Record<string, number>>
  readonly busy: boolean
  readonly showResolved?: boolean | undefined
  readonly onShowResolvedChange?: ((show: boolean) => void) | undefined
  readonly onSelectThread: (threadId: string) => void
  readonly onRevealPassage: (threadId: string) => void
  readonly onCreateThread: (body: string) => Promise<void>
  readonly onCancelDraftThread: () => void
  readonly onReplyThread: (threadId: string, body: string) => Promise<void>
  readonly onMarkThreadRead: (threadId: string) => Promise<void>
  readonly onResolveThread: (threadId: string) => Promise<void>
  readonly onReopenThread: (threadId: string) => Promise<void>
  readonly onCollapse: () => void
}

function NewThreadPlate({
  anchor,
  body,
  busy,
  onBodyChange,
  onSubmit,
  onCancel,
}: Readonly<{
  readonly anchor: TextPassageAnchor
  readonly body: string
  readonly busy: boolean
  readonly onBodyChange: (body: string) => void
  readonly onSubmit: (event: SyntheticEvent<HTMLFormElement>) => void
  readonly onCancel: () => void
}>): ReactElement {
  return (
    <CalloutPlateFrame surface="draft" testId="new-thread-card" active={false} resolved={false}>
      <span className="cad-callout-datum-bar block truncate px-2.5 py-1 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-blue-ink)]">
        {`NEW THREAD · § ${anchor.headingPath}`}
      </span>
      <form className="px-2.5 py-2" onSubmit={onSubmit}>
        <blockquote className="cad-comment-prose m-0 min-w-0 font-mono text-[11.5px] leading-snug text-[var(--cad-ink)]">
          {`“${anchor.quote}”`}
        </blockquote>
        <textarea
          aria-label="New comment body"
          rows={3}
          value={body}
          onChange={(event) => {
            onBodyChange(event.target.value)
          }}
          placeholder="Say what should change here."
          className="cad-comment-composer mt-2 w-full rounded-cad border border-[var(--cad-line)] bg-white p-2.5 text-[13px] leading-[1.5] text-[var(--cad-ink)] outline-none placeholder:text-[var(--cad-ink-2)] focus:border-[var(--cad-blue)]"
        />
        <div className="mt-1.5 flex items-center justify-end gap-1.5">
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm" variant="primary" disabled={busy}>
            Post the comment
          </Button>
        </div>
      </form>
    </CalloutPlateFrame>
  )
}

function ResolvedThreadsControl({
  resolvedCount,
  showResolved,
  onToggle,
}: Readonly<{
  readonly resolvedCount: number
  readonly showResolved: boolean
  readonly onToggle: () => void
}>): ReactElement | null {
  if (resolvedCount === 0) {
    return null
  }
  return (
    <button
      type="button"
      aria-pressed={showResolved}
      onClick={onToggle}
      className="cursor-pointer border-0 bg-transparent p-0.5 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase hover:underline"
    >
      {`${showResolved ? 'Hide' : 'Show'} resolved (${String(resolvedCount)})`}
    </button>
  )
}

/** @riviere-role ui-component */
export function CommentThreadsMargin({
  docType,
  threads,
  selectedThreadId,
  draftAnchor,
  passageTops,
  busy,
  showResolved: controlledShowResolved,
  onShowResolvedChange,
  onSelectThread,
  onRevealPassage,
  onCreateThread,
  onCancelDraftThread,
  onReplyThread,
  onMarkThreadRead,
  onResolveThread,
  onReopenThread,
  onCollapse,
}: Readonly<CommentThreadsMarginProps>): ReactElement {
  const [newThreadBody, setNewThreadBody] = useState('')
  const [openThreadIds, setOpenThreadIds] = useState<readonly string[]>([])
  const [internalShowResolved, setInternalShowResolved] = useState(false)
  const [, setPlateResizeCount] = useState(0)
  const [plateLayer, setPlateLayer] = useState<HTMLDivElement | null>(null)
  const [layout, setLayout] = useState<MarginLayout>(UNMEASURED_LAYOUT)
  const expandedSelectionRef = useRef<string | undefined>(undefined)
  const pendingRevealRef = useRef<string | undefined>(undefined)

  const showResolved = controlledShowResolved ?? internalShowResolved
  const setShowResolved = (next: boolean): void => {
    if (onShowResolvedChange !== undefined) {
      onShowResolvedChange(next)
      return
    }
    setInternalShowResolved(next)
  }

  const discussion = resolveDocumentDiscussion({ threads, docType, showResolved })
  const shownThreads = discussion.marginThreads

  useEffect(() => {
    if (selectedThreadId === undefined) {
      expandedSelectionRef.current = undefined
      return
    }
    if (expandedSelectionRef.current === selectedThreadId) {
      return
    }
    const target = discussion.documentThreads.find((thread) => thread.id === selectedThreadId)
    if (target === undefined) {
      return
    }
    expandedSelectionRef.current = selectedThreadId
    pendingRevealRef.current = selectedThreadId
    setOpenThreadIds((current) =>
      current.includes(selectedThreadId) ? current : [...current, selectedThreadId],
    )
    if (CommentThreadReading.fromSnapshot(target).unreadMessages().length > 0) {
      void onMarkThreadRead(selectedThreadId)
    }
  }, [selectedThreadId, discussion.documentThreads, onMarkThreadRead])

  useLayoutEffect(() => {
    if (plateLayer === null) {
      return
    }
    const measured: MarginLayout = {
      originTop: readPlateLayerTop(plateLayer),
      plateHeights: readPlateHeights(plateLayer),
    }
    setLayout((previous) => (isSameLayout(previous, measured) ? previous : measured))
    const pendingThreadId = pendingRevealRef.current
    if (pendingThreadId === undefined) {
      return
    }
    const plate = plateLayer.querySelector(`[data-plate-id="${pendingThreadId}"]`)
    if (!(plate instanceof HTMLElement)) {
      return
    }
    pendingRevealRef.current = undefined
    revealInWorkspaceSeat(plate)
  })

  function passageTopFor(threadId: string): number | undefined {
    const passageTop = passageTops[threadId]
    return passageTop === undefined ? undefined : passageTop - layout.originTop
  }

  function placements(): readonly AlignedPlatePlacement[] {
    const threadPlacements = shownThreads.map((thread) => ({
      id: thread.id,
      passageTop: passageTopFor(thread.id),
      height: layout.plateHeights[thread.id] ?? 0,
    }))
    if (draftAnchor === undefined) {
      return threadPlacements
    }
    return [
      {
        id: DRAFT_PLATE_ID,
        passageTop: undefined,
        height: layout.plateHeights[DRAFT_PLATE_ID] ?? 0,
      },
      ...threadPlacements,
    ]
  }

  const plateTops = resolveAlignedPlateTops(placements(), MARGIN_HEADER_GAP)
  const draftPlateTop = plateTop(plateTops, DRAFT_PLATE_ID)
  const placedThreads = shownThreads.flatMap((thread) => {
    const top = plateTop(plateTops, thread.id)
    return top === undefined ? [] : [{ thread, top }]
  })

  function toggleThread(threadId: string): void {
    if (openThreadIds.includes(threadId)) {
      closeThread(threadId)
      return
    }
    setOpenThreadIds((current) => [...current, threadId])
    void onMarkThreadRead(threadId)
  }

  function closeThread(threadId: string): void {
    setOpenThreadIds((current) => current.filter((openThreadId) => openThreadId !== threadId))
  }

  function handleCreateSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault()
    const trimmed = newThreadBody.trim()
    if (trimmed.length === 0 || busy) {
      return
    }
    void onCreateThread(trimmed).then(() => {
      setNewThreadBody('')
    })
  }

  return (
    <aside className="cad-comment-margin-column flex flex-col" aria-label="Document margin threads">
      <div className="flex h-9 items-center justify-between rounded-cad border border-white/95 bg-[var(--cad-glass-hi)] pr-2 pl-3 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase shadow-xs">
        <span>{`Threads (${String(discussion.documentThreads.length)})`}</span>
        <button
          type="button"
          onClick={onCollapse}
          aria-label="Collapse threads panel"
          title="Hide threads"
          className="grid h-[22px] w-[22px] cursor-pointer place-items-center rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue-ink)]"
        >
          <ChevronRight size={13} />
        </button>
      </div>

      {discussion.documentThreads.length === 0 ? (
        <div className="mt-1 rounded-cad border border-dashed border-[var(--cad-line)] p-3 font-mono text-[10.5px] leading-relaxed text-[var(--cad-ink)] uppercase">
          No comments yet. Select any text on the page to start one.
        </div>
      ) : (
        <div className="mt-1 flex items-center justify-between gap-2 rounded-cad border border-[var(--cad-line-soft)] bg-[var(--cad-glass-hi)] px-2 py-1 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
          <span>{`${String(discussion.openCount)} open`}</span>
          <ResolvedThreadsControl
            resolvedCount={discussion.resolvedCount}
            showResolved={showResolved}
            onToggle={() => {
              setShowResolved(!showResolved)
            }}
          />
        </div>
      )}

      <div
        ref={setPlateLayer}
        data-plate-area="threads"
        className="relative"
        style={{ height: `${String(plateLayerHeight(plateTops, layout.plateHeights))}px` }}
      >
        {draftAnchor === undefined || draftPlateTop === undefined ? null : (
          <div
            data-plate-id={DRAFT_PLATE_ID}
            className="absolute inset-x-0"
            style={{ top: `${String(draftPlateTop)}px` }}
          >
            <NewThreadPlate
              anchor={draftAnchor}
              body={newThreadBody}
              busy={busy}
              onBodyChange={setNewThreadBody}
              onSubmit={handleCreateSubmit}
              onCancel={onCancelDraftThread}
            />
          </div>
        )}

        {placedThreads.map(({ thread, top }) => (
          <div
            key={thread.id}
            data-plate-id={thread.id}
            className="absolute inset-x-0"
            style={{ top: `${String(top)}px` }}
          >
            <CommentThreadPlate
              thread={thread}
              selected={thread.id === selectedThreadId}
              expanded={openThreadIds.includes(thread.id)}
              busy={busy}
              onSelect={() => {
                onSelectThread(thread.id)
              }}
              onRevealPassage={() => {
                onRevealPassage(thread.id)
              }}
              onToggleExpanded={() => {
                toggleThread(thread.id)
              }}
              onReply={(body) => onReplyThread(thread.id, body)}
              onResolve={() => {
                closeThread(thread.id)
                return onResolveThread(thread.id)
              }}
              onReopen={() => onReopenThread(thread.id)}
              onPlateResized={() => {
                setPlateResizeCount((count) => count + 1)
              }}
            />
          </div>
        ))}
      </div>
    </aside>
  )
}
