import {
  type CommentThreadSnapshot,
  type PlanningDocumentType,
  type TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { ChevronRight } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import { Button } from '../../design-system/primitives'
import { CommentComposer } from './comment-composer'
import { CommentThreadPlate } from './comment-thread-plate'
import {
  arePlateMeasurementsEqual,
  draftCommentId,
  plateLayerHeight,
  plateTop,
  readPlateHeights,
  readPlateLayerTop,
  resolveAlignedPlateTops,
  revealInWorkspaceSeat,
  type AlignedPlatePlacement,
} from './passage-alignment'
import { resolveDocumentDiscussion, type DocumentDiscussion } from './document-discussion'

const DRAFT_COMMENT_ID = draftCommentId()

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
  readonly onCreateThread: (body: string) => Promise<boolean>
  readonly onCancelDraftThread: () => void
  readonly onReplyThread: (threadId: string, body: string) => Promise<boolean>
  readonly onMarkThreadRead: (threadId: string) => Promise<void>
  readonly onResolveThread: (threadId: string) => Promise<void>
  readonly onReopenThread: (threadId: string) => Promise<void>
  readonly onCollapse: () => void
}

function NewCommentPlate({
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
  readonly onSubmit: () => void
  readonly onCancel: () => void
}>): ReactElement {
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    formRef.current?.querySelector('textarea')?.focus({ preventScroll: true })
  }, [anchor])

  return (
    <article
      aria-label="New comment"
      data-testid="new-thread-card"
      className="cad-comment-plate cad-comment-plate-active"
    >
      <form
        ref={formRef}
        className="space-y-3 px-3.5 py-3"
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit()
        }}
      >
        <h3 className="text-body font-semibold text-[var(--cad-ink)]">New comment</h3>
        <blockquote className="cad-comment-clamp-4 border-l-2 border-[var(--cad-line)] pl-2.5 text-small text-[var(--cad-ink-2)]">
          {anchor.quote}
        </blockquote>
        <CommentComposer
          label="Your comment"
          value={body}
          placeholder="What should change here?"
          onSubmit={onSubmit}
          onValueChange={onBodyChange}
        />
        <div className="flex items-center gap-2">
          <Button
            type="submit"
            size="sm"
            variant="primary"
            disabled={busy || body.trim().length === 0}
          >
            Post the comment
          </Button>
          <Button size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </article>
  )
}

/** A comment that an agent started has no read mark until somebody opens it. */
function isReadToTheEnd(thread: CommentThreadSnapshot): boolean {
  return thread.messages.at(-1)?.id === thread.lastReadMessageId
}

function marginSummary(discussion: DocumentDiscussion): string {
  return discussion.documentThreads.length === 0
    ? 'Select a passage in the document to comment on it.'
    : `${String(discussion.openCount)} open`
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
  const revealedPlaceRef = useRef<string | undefined>(undefined)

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
    if (!isReadToTheEnd(target)) {
      void onMarkThreadRead(selectedThreadId)
    }
  }, [selectedThreadId, discussion.documentThreads, onMarkThreadRead])

  useEffect(() => {
    if (draftAnchor !== undefined) {
      pendingRevealRef.current = DRAFT_COMMENT_ID
      setPlateResizeCount((count) => count + 1)
    }
  }, [draftAnchor])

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
    // The document gets narrower when this column opens, and its passages move. The plate is
    // revealed again until it stays in its place.
    const place = `${pendingThreadId} ${plate.style.top}`
    if (revealedPlaceRef.current === place) {
      pendingRevealRef.current = undefined
      revealedPlaceRef.current = undefined
      return
    }
    revealedPlaceRef.current = place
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
        id: DRAFT_COMMENT_ID,
        passageTop: passageTopFor(DRAFT_COMMENT_ID) ?? 0,
        height: layout.plateHeights[DRAFT_COMMENT_ID] ?? 0,
      },
      ...threadPlacements,
    ]
  }

  const plateTops = resolveAlignedPlateTops(
    placements(),
    MARGIN_HEADER_GAP,
    draftAnchor === undefined ? selectedThreadId : DRAFT_COMMENT_ID,
  )
  const draftPlateTop = plateTop(plateTops, DRAFT_COMMENT_ID)
  const placedThreads = shownThreads.flatMap((thread) => {
    const top = plateTop(plateTops, thread.id)
    return top === undefined ? [] : [{ thread, top }]
  })

  function openThread(thread: CommentThreadSnapshot): void {
    expandedSelectionRef.current = thread.id
    setOpenThreadIds((current) => [...current, thread.id])
    if (!isReadToTheEnd(thread)) {
      void onMarkThreadRead(thread.id)
    }
    onSelectThread(thread.id)
  }

  function closeThread(threadId: string): void {
    setOpenThreadIds((current) => current.filter((openThreadId) => openThreadId !== threadId))
  }

  function postNewComment(): void {
    const trimmed = newThreadBody.trim()
    if (trimmed.length === 0 || busy) {
      return
    }
    void onCreateThread(trimmed).then((posted) => {
      setNewThreadBody((words) => (posted ? '' : words))
    })
  }

  return (
    <aside className="cad-comment-margin-column" aria-label="Comments on the document">
      <div className="cad-panel px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-body font-semibold text-[var(--cad-ink)]">Comments</h2>
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Hide the comments"
            title="Hide the comments"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-cad text-[var(--cad-ink-2)] hover:bg-[var(--cad-neutral-tint)] hover:text-[var(--cad-ink)]"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="flex items-baseline justify-between gap-3 pb-1 text-body">
          <p className="text-[var(--cad-ink-2)]">{marginSummary(discussion)}</p>
          {discussion.resolvedCount === 0 ? null : (
            <button
              type="button"
              aria-pressed={showResolved}
              onClick={() => {
                setShowResolved(!showResolved)
              }}
              className="shrink-0 cursor-pointer font-medium text-[var(--cad-blue-ink)] hover:underline"
            >
              {`${showResolved ? 'Hide' : 'Show'} ${String(discussion.resolvedCount)} resolved`}
            </button>
          )}
        </div>
      </div>

      <div
        ref={setPlateLayer}
        data-plate-area="threads"
        className="relative"
        style={{ height: `${String(plateLayerHeight(plateTops, layout.plateHeights))}px` }}
      >
        {draftAnchor === undefined || draftPlateTop === undefined ? null : (
          <div
            data-plate-id={DRAFT_COMMENT_ID}
            className="absolute inset-x-0"
            style={{ top: `${String(draftPlateTop)}px` }}
          >
            <NewCommentPlate
              anchor={draftAnchor}
              body={newThreadBody}
              busy={busy}
              onBodyChange={setNewThreadBody}
              onSubmit={postNewComment}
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
              onOpen={() => {
                openThread(thread)
              }}
              onClose={() => {
                closeThread(thread.id)
              }}
              onRevealPassage={() => {
                onRevealPassage(thread.id)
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
