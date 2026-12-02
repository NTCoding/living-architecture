import { useState, type ReactElement, type ReactNode } from 'react'
import { GlassPanel, StatusSignal } from '../../design-system/primitives'
import { ThreadMargin, type MockupThread } from './mockup-thread-card'

const STAGE_LABELS = [
  'Problem definition',
  'Solution exploration',
  'PRD',
  'Architecture',
  'Dogfooding',
  'Delivery planning',
  'Task creation',
  'Planning complete',
]

/** @riviere-role ui-component */
export type MockupStagePhase = 'preparing' | 'drafting'

const PHASE_LABELS: Readonly<Record<MockupStagePhase, string>> = {
  preparing: 'PREPARING',
  drafting: 'DRAFTING',
}

function stageSignalLabel(ordinal: number, label: string, phase?: MockupStagePhase | undefined): string {
  const step = `STAGE ${String(ordinal)} OF ${String(STAGE_LABELS.length)} · ${label.toUpperCase()}`
  if (phase === undefined) {
    return step
  }
  return `${step} · ${PHASE_LABELS[phase]}`
}

/** @riviere-role ui-component */
export function MockupEpicBadge(): ReactElement {
  return (
    <span className="flex items-center gap-1 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--cad-navy)]">
      EP-15
      <span className="text-[var(--cad-ink-2)]">▾</span>
    </span>
  )
}

function resolveRowClasses(isSelected: boolean, isDone: boolean): string {
  if (isSelected) {
    return 'bg-[var(--cad-blue)]/8 font-semibold text-[var(--cad-blue-ink)]'
  }
  return isDone ? 'text-[var(--cad-ink)]' : 'text-[var(--cad-ink-2)]'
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
      <div className="flex h-9 items-center justify-between border-b border-[var(--cad-line-soft)] pr-2 pl-3 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase">
        <span>{`Stages (${String(STAGE_LABELS.length)})`}</span>
        <span className="grid h-[22px] w-[22px] place-items-center rounded-cad border border-[var(--cad-line)] text-[var(--cad-ink-2)]">
          ‹
        </span>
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
                <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                  {String(ordinal).padStart(2, '0')}
                </span>
                {label}
              </span>
              <span className="font-mono text-[10.5px]">
                {isDone ? (
                  <span className="text-[var(--cad-teal-ink)]">✓</span>
                ) : (
                  <span className={isSelected ? 'text-[var(--cad-blue-ink)]' : 'text-[var(--cad-ink-2)]'}>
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
  phase,
  notify,
  fileName,
  action,
}: Readonly<{
  readonly ordinal: number
  readonly label: string
  readonly phase?: MockupStagePhase | undefined
  readonly notify?: ReactElement | undefined
  readonly fileName: string
  readonly action?: ReactElement | undefined
}>): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3 py-2">
      <StatusSignal label={stageSignalLabel(ordinal, label, phase)} tone="amber" />
      <div className="flex items-center gap-3">
        <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">{fileName}</span>
        {notify}
        {action}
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
      <div className="w-[300px] shrink-0">
        <div className="rounded-cad border border-dashed border-[var(--cad-line)] p-3 font-mono text-[10.5px] leading-relaxed text-[var(--cad-ink)]">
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
  phase,
  action,
  notify,
  fileName,
  threads,
  emptyMargin,
  children,
}: Readonly<{
  readonly ordinal: number
  readonly label: string
  readonly phase?: MockupStagePhase | undefined
  readonly action?: ReactElement | undefined
  readonly notify?: ReactElement | undefined
  readonly fileName: string
  readonly threads: readonly MockupThread[]
  readonly emptyMargin: string
  readonly children: ReactNode
}>): ReactElement {
  const [commentsOpen] = useState(true)
  return (
    <div className="flex items-start gap-3">
      <MockupStageRail selectedOrdinal={ordinal} />

      <div className="min-w-0 flex-1 space-y-2">
        <MockupStageBar
          ordinal={ordinal}
          label={label}
          phase={phase}
          notify={notify}
          fileName={fileName}
          action={action}
        />
        <GlassPanel elevated padding="md">
          <article className="cad-prose-measure mx-auto">{children}</article>
        </GlassPanel>
      </div>

      {commentsOpen ? <CommentsColumn threads={threads} emptyMargin={emptyMargin} /> : null}
    </div>
  )
}

/** @riviere-role ui-component */
export function MockupApproveButton({
  blocked,
  approveLabel,
}: Readonly<{
  readonly blocked: boolean
  readonly approveLabel: string
}>): ReactElement {
  return (
    <span
      className={`rounded-cad px-2.5 py-1 font-mono text-[10.5px] font-semibold tracking-wider uppercase ${
        blocked
          ? 'bg-[var(--cad-line)] text-[var(--cad-ink-2)]'
          : 'bg-[var(--cad-navy)] text-white'
      }`}
    >
      {blocked ? 'APPROVE BLOCKED' : approveLabel}
    </span>
  )
}
