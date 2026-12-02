import { useState, type ReactElement } from 'react'
import { CadMockupDocumentColumn } from './comment-cad-document'
import {
  CadCommentAnchorMark,
  CadCommentAuthorLabel,
  CadCommentCounts,
  CadCommentFoot,
  CadCommentMessage,
  CadCommentPassageQuote,
  CadCommentStatusWord,
  cadCommentSlotOrder,
  type CadCommentSlot,
  type CadCommentSlots,
} from './comment-cad-pieces'

function DraftingElbowLeader({ active }: Readonly<{ readonly active: boolean }>): ReactElement {
  const strokeToken = active ? 'var(--cad-blue)' : 'var(--cad-ink-2)'
  return (
    <svg
      width="32"
      height="26"
      viewBox="0 0 32 26"
      fill="none"
      aria-hidden="true"
      className="mt-3 shrink-0"
    >
      <circle
        cx="5"
        cy="6"
        r="3"
        stroke={strokeToken}
        strokeWidth="1.25"
        fill="var(--cad-paper-card)"
      />
      <polyline
        points="8,6 16,6 22,14 32,14"
        stroke={strokeToken}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CornerReticles({ active }: Readonly<{ readonly active: boolean }>): ReactElement {
  const colorClass = active ? 'border-[var(--cad-blue)]' : 'border-[var(--cad-ink-2)]'
  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 left-1 h-1.5 w-1.5 border-t border-l ${colorClass}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-1 bottom-1 h-1.5 w-1.5 border-r border-b ${colorClass}`}
      />
    </>
  )
}

function calloutHaloClass(active: boolean, resolved: boolean): string {
  if (active) {
    return 'cad-callout-halo cad-callout-halo-active'
  }
  return resolved ? 'cad-callout-halo cad-callout-halo-recessed' : 'cad-callout-halo'
}

function CalloutPlate({
  slot,
  active,
  onSelect,
  onOpenThread,
}: Readonly<{
  readonly slot: CadCommentSlot
  readonly active: boolean
  readonly onSelect: () => void
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  const haloClass = calloutHaloClass(active, slot.comment.status === 'resolved')

  return (
    <div className="flex items-start">
      <DraftingElbowLeader active={active} />
      <article
        data-comment-surface="callout-plate"
        data-comment-anchor={slot.comment.id}
        data-comment-active={active ? 'true' : 'false'}
        className={`${haloClass} min-w-0 flex-1`}
      >
        <CornerReticles active={active} />
        <div className="cad-callout-core overflow-hidden">
          <div className="cad-callout-datum-bar flex items-center justify-between gap-2 px-3 py-1.5">
            <button
              type="button"
              aria-pressed={active}
              aria-label={`Focus comment on passage ${String(slot.ordinal)}`}
              onClick={onSelect}
              className="flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left"
            >
              <span className="font-mono text-[10.5px] font-semibold text-[var(--cad-blue-ink)]">
                {`[0${String(slot.ordinal)}]`}
              </span>
              <CadCommentAuthorLabel comment={slot.comment} />
            </button>
            <CadCommentStatusWord comment={slot.comment} />
          </div>

          <div className="px-3 py-2.5">
            <CadCommentMessage comment={slot.comment} />
            <div className="mt-2 border-t border-[var(--cad-line-soft)] pt-1.5">
              <CadCommentPassageQuote comment={slot.comment} />
            </div>
            <div className="mt-2 border-t border-[var(--cad-line-soft)] pt-2">
              <CadCommentFoot comment={slot.comment} onOpenThread={onOpenThread} />
            </div>
          </div>
        </div>
      </article>
    </div>
  )
}

/** @riviere-role ui-component */
export function CalloutPlateComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CadCommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  const [activeId, setActiveId] = useState(slots.problem.comment.id)
  const orderedSlots = cadCommentSlotOrder(slots)

  return (
    <div className="relative flex items-stretch pb-3">
      <div className="min-w-0 flex-1">
        <CadMockupDocumentColumn
          activeAnchorId={activeId}
          onSelectAnchor={setActiveId}
          maintainerMarker={
            <CadCommentAnchorMark
              ordinal={slots.maintainer.ordinal}
              active={activeId === slots.maintainer.comment.id}
            />
          }
          problemMarker={
            <CadCommentAnchorMark
              ordinal={slots.problem.ordinal}
              active={activeId === slots.problem.comment.id}
            />
          }
        />
      </div>
      <aside
        aria-label="CAD callout plate comments"
        className="relative z-10 -ml-14 w-[396px] shrink-0"
      >
        <div className="mb-2.5 flex items-center justify-between pr-1 pl-16">
          <CadCommentCounts comments={orderedSlots.map((slot) => slot.comment)} />
          <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
            OVERHANG
          </span>
        </div>
        <div className="space-y-3.5">
          {orderedSlots.map((slot) => (
            <CalloutPlate
              key={slot.comment.id}
              slot={slot}
              active={activeId === slot.comment.id}
              onSelect={() => {
                setActiveId(slot.comment.id)
              }}
              onOpenThread={onOpenThread}
            />
          ))}
        </div>
      </aside>
    </div>
  )
}
