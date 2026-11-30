import { useState, type ReactElement, type ReactNode } from 'react'
import { GlassPanel, StatusSignal } from '../../design-system/primitives'
import { StageBanner } from './mockup-stage-banner'
import { ThreadMargin, type MockupThread } from './mockup-thread-card'

const STAGE_LABELS = [
  'Problem definition',
  'Solution exploration',
  'PRD drafting',
  'PRD approval',
  'Architecture drafting',
  'Architecture approval',
  'Dogfooding',
  'Delivery planning',
  'Task creation',
  'Planning complete',
]

/** @riviere-role ui-component */
export function MockupEpicBadge(): ReactElement {
  return (
    <span className="flex items-center gap-1 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--cad-navy)]">
      EP-15
      <span className="text-[var(--cad-ink-3)]">▾</span>
    </span>
  )
}

function resolveRowClasses(isSelected: boolean, isDone: boolean): string {
  if (isSelected) {
    return 'bg-[var(--cad-blue)]/8 font-semibold text-[var(--cad-blue)]'
  }
  return isDone ? 'text-[var(--cad-ink-2)]' : 'text-[var(--cad-ink-3)]'
}

/** @riviere-role ui-component */
export function MockupStageRail({
  selectedOrdinal,
}: Readonly<{ readonly selectedOrdinal: number }>): ReactElement {
  return (
    <nav
      aria-label="Mockup stage rail"
      className="w-[210px] shrink-0 overflow-hidden rounded-cad border border-white/95 bg-[var(--cad-glass-hi)] shadow-xs"
    >
      <div className="flex h-9 items-center border-b border-[var(--cad-line-soft)] px-3 font-mono text-[10px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase">
        Stages (10)
      </div>
      <ol className="m-0 list-none p-0">
        {STAGE_LABELS.map((label, index) => {
          const ordinal = index + 1
          const isSelected = ordinal === selectedOrdinal
          const isDone = ordinal < selectedOrdinal
          const rowClasses = resolveRowClasses(isSelected, isDone)
          return (
            <li
              key={label}
              className={`flex items-center justify-between border-b border-[var(--cad-line-soft)] px-2.5 py-2 text-[12px] last:border-b-0 ${rowClasses}`}
            >
              <span className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
                  {String(ordinal).padStart(2, '0')}
                </span>
                {label}
              </span>
              <span className="font-mono text-[10.5px]">
                {isDone ? (
                  <span className="text-[var(--cad-teal)]">✓</span>
                ) : (
                  <span className={isSelected ? 'text-[var(--cad-blue)]' : 'text-[var(--cad-ink-3)]'}>
                    {isSelected ? '▶' : '·'}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** @riviere-role ui-component */
export function MockupStageBar({
  ordinal,
  label,
  openComments,
  fileName,
  commentsOpen,
  onToggleComments,
}: Readonly<{
  readonly ordinal: number
  readonly label: string
  readonly openComments: number
  readonly fileName: string
  readonly commentsOpen: boolean
  readonly onToggleComments: () => void
}>): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <StatusSignal
          label={`STAGE ${String(ordinal)} OF 10 · ${label.toUpperCase()}`}
          tone="amber"
        />
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleComments}
          className="cursor-pointer rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-1 font-mono text-[9.5px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue)]"
        >
          {`${commentsOpen ? 'Hide' : 'Show'} comments · ${String(openComments)} open`}
        </button>
        <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">{fileName}</span>
      </div>
    </div>
  )
}

function CommentsColumn({
  threads,
  emptyMargin,
}: Readonly<{
  readonly threads: readonly MockupThread[]
  readonly emptyMargin: string
}>): ReactElement {
  if (threads.length === 0) {
    return (
      <div className="w-[260px] shrink-0">
        <div className="rounded-cad border border-dashed border-[var(--cad-line)] p-3 font-mono text-[10.5px] leading-relaxed text-[var(--cad-ink-3)]">
          {emptyMargin}
        </div>
      </div>
    )
  }
  return <ThreadMargin threads={threads} />
}

/** @riviere-role ui-component */
export function MockupWorkspace({
  ordinal,
  label,
  theAgent,
  you,
  then,
  openComments,
  fileName,
  threads,
  emptyMargin,
  children,
}: Readonly<{
  readonly ordinal: number
  readonly label: string
  readonly theAgent: string
  readonly you: string
  readonly then: string
  readonly openComments: number
  readonly fileName: string
  readonly threads: readonly MockupThread[]
  readonly emptyMargin: string
  readonly children: ReactNode
}>): ReactElement {
  const [commentsOpen, setCommentsOpen] = useState(true)
  return (
    <div className="flex items-start gap-3">
      <MockupStageRail selectedOrdinal={ordinal} />

      <div className="min-w-0 flex-1 space-y-2">
        <MockupStageBar
          ordinal={ordinal}
          label={label}
          openComments={openComments}
          fileName={fileName}
          commentsOpen={commentsOpen}
          onToggleComments={() => {
            setCommentsOpen((previous) => !previous)
          }}
        />
        <StageBanner theAgent={theAgent} you={you} then={then} />
        <GlassPanel elevated padding="md">
          <article className="cad-prose-measure mx-auto">{children}</article>
        </GlassPanel>
      </div>

      {commentsOpen ? <CommentsColumn threads={threads} emptyMargin={emptyMargin} /> : null}
    </div>
  )
}

/** @riviere-role ui-component */
export function MockupApproveBar({
  blocked,
  reason,
  approveLabel,
}: Readonly<{
  readonly blocked: boolean
  readonly reason: string
  readonly approveLabel: string
}>): ReactElement {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)]/70 px-3 py-2.5">
      <div>
        <div className="text-[12.5px] font-semibold text-[var(--cad-ink)]">
          {blocked ? 'This stage cannot be approved yet.' : 'This stage can be approved.'}
        </div>
        <div className="text-[11px] text-[var(--cad-ink-2)]">{reason}</div>
      </div>
      <StatusSignal label={blocked ? 'APPROVE BLOCKED' : approveLabel} tone={blocked ? 'amber' : 'teal'} />
    </div>
  )
}
