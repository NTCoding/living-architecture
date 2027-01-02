import type {
  CommentThreadSnapshot,
  PlanningDocumentType,
  PlanningStage,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { ChevronLeft } from 'lucide-react'
import type { ReactElement } from 'react'
import { stagePhaseLabel } from './stage-phase-label'

function countOpenThreadsByDocument(
  threads: readonly CommentThreadSnapshot[],
): Readonly<Partial<Record<PlanningDocumentType, number>>> {
  const counts: Partial<Record<PlanningDocumentType, number>> = {}
  for (const thread of threads) {
    if (thread.status === 'open') {
      counts[thread.docType] = (counts[thread.docType] ?? 0) + 1
    }
  }
  return counts
}

function resolveRowClasses(row: PlanningStageRailRow, isSelected: boolean): string {
  if (isSelected) {
    return 'bg-[var(--cad-blue)]/8 text-[var(--cad-blue-ink)] font-semibold'
  }
  if (row.state === 'locked') {
    return 'text-[var(--cad-ink-2)] hover:bg-[var(--cad-paper)]/60'
  }
  if (row.state === 'current') {
    return 'text-[var(--cad-ink)] hover:bg-[var(--cad-paper)]/60'
  }
  return 'text-[var(--cad-ink-2)] hover:bg-[var(--cad-paper)]/60'
}

/** The last stage is the end of the planning, so an epic that reached it has nothing left to do there. */
function isFinished(row: PlanningStageRailRow): boolean {
  return row.state === 'complete' || (row.state === 'current' && row.stage === 'planning-complete')
}

function resolveRowMarker(row: PlanningStageRailRow): string {
  const phaseLabel = stagePhaseLabel(row)
  if (phaseLabel !== undefined) {
    return phaseLabel
  }
  if (isFinished(row)) {
    return '✓'
  }
  return '·'
}

/** @riviere-role ui-component */
export interface EpicStageRailProps {
  readonly rows: readonly PlanningStageRailRow[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly selectedStage: PlanningStage | undefined
  readonly onSelectStage: (stage: PlanningStage) => void
  readonly onCollapse: () => void
}

/** @riviere-role ui-component */
export function EpicStageRail({
  rows,
  threads,
  selectedStage,
  onSelectStage,
  onCollapse,
}: Readonly<EpicStageRailProps>): ReactElement {
  const openThreads = countOpenThreadsByDocument(threads)

  return (
    <nav
      aria-label="Epic planning stages"
      className="w-[210px] shrink-0 overflow-hidden rounded-cad border border-white/95 bg-[var(--cad-glass-hi)] shadow-xs"
    >
      <div className="flex h-9 items-center justify-between border-b border-[var(--cad-line-soft)] pr-2 pl-3 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase">
        <span>{`Stages (${String(rows.length)})`}</span>
        <button
          type="button"
          onClick={onCollapse}
          aria-label="Collapse stage rail"
          title="Collapse stages"
          className="grid h-[22px] w-[22px] cursor-pointer place-items-center rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue-ink)]"
        >
          <ChevronLeft size={13} />
        </button>
      </div>

      <ol className="m-0 list-none p-0">
        {rows.map((row) => {
          const isSelected = row.stage === selectedStage
          const threadCount =
            row.documentType === undefined ? 0 : (openThreads[row.documentType] ?? 0)
          const rowClasses = resolveRowClasses(row, isSelected)

          return (
            <li key={row.stage}>
              <button
                type="button"
                onClick={() => {
                  onSelectStage(row.stage)
                }}
                aria-current={row.state === 'current' ? 'step' : undefined}
                className={`flex w-full cursor-pointer items-start justify-between gap-2 border-b border-[var(--cad-line-soft)] px-2.5 py-2 text-left text-[12px] last:border-b-0 ${rowClasses}`}
              >
                <span className="flex min-w-0 items-start gap-1.5">
                  <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                    {String(row.ordinal).padStart(2, '0')}
                  </span>
                  <span className="min-w-0">{row.label}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10.5px]">
                  {/* The phase word never gives way to the open-thread count: the rail is one of the
                      places the stage says what it is doing, and the count is said beside it. */}
                  <span
                    className={
                      isFinished(row) ? 'text-[var(--cad-teal-ink)]' : 'text-[var(--cad-ink-2)]'
                    }
                  >
                    {resolveRowMarker(row)}
                  </span>
                  {threadCount > 0 ? (
                    <span
                      className="font-semibold text-[var(--cad-blue-ink)]"
                      title={`${String(threadCount)} open comment${threadCount === 1 ? '' : 's'}`}
                    >
                      {String(threadCount)}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
