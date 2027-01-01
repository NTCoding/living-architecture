import type {
  CommentThreadSnapshot,
  PlanningDocumentType,
  PlanningStage,
  PlanningStageRailRow,
  PlanningStageRailState,
} from '@software-factory/planning-published-language'
import { Check, ChevronLeft, Flag, MessageSquare } from 'lucide-react'
import type { ReactElement } from 'react'
import { counted } from '../../design-system/primitives'
import { stageSignal } from './stage-phase-label'

/** The last stage has nothing to do once the epic reaches it, so it counts as done. */
function shownStateOf(row: PlanningStageRailRow): PlanningStageRailState {
  return row.state === 'current' && row.phase === undefined ? 'complete' : row.state
}

const MARKER_CLASSES: Readonly<Record<PlanningStageRailState, string>> = {
  complete: 'bg-[var(--cad-teal-ink)] text-white',
  current: 'bg-[var(--cad-action)] text-white',
  locked: 'bg-[var(--cad-neutral-tint)] text-[var(--cad-ink-2)]',
}

/** The last stage only says that the plan is complete, so it has no number. */
function StageMarker({
  row,
  state,
}: Readonly<{
  readonly row: PlanningStageRailRow
  readonly state: PlanningStageRailState
}>): ReactElement {
  if (state === 'complete') {
    return <Check size={12} strokeWidth={3} />
  }
  return row.stage === 'planning-complete' ? (
    <Flag size={11} strokeWidth={2.5} />
  ) : (
    <>{row.ordinal}</>
  )
}

function openCommentsOn(
  threads: readonly CommentThreadSnapshot[],
  documentType: PlanningDocumentType | undefined,
): number {
  return threads.filter((thread) => thread.status === 'open' && thread.docType === documentType)
    .length
}

function StageRow({
  row,
  openComments,
  agentIsAbsent,
  selected,
  onSelect,
}: Readonly<{
  readonly row: PlanningStageRailRow
  readonly agentIsAbsent: boolean
  readonly openComments: number
  readonly selected: boolean
  readonly onSelect: () => void
}>): ReactElement {
  const rowClasses = selected ? 'bg-[var(--cad-blue-tint)]' : 'hover:bg-[var(--cad-neutral-tint)]'
  const state = shownStateOf(row)
  const signal = stageSignal(row, { agentIsAbsent, hasResult: false })
  const markerClasses =
    selected && state === 'locked' ? 'bg-white text-[var(--cad-ink)]' : MARKER_CLASSES[state]
  const labelClasses = state === 'locked' ? 'text-[var(--cad-ink-2)]' : 'text-[var(--cad-ink)]'
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'page' : undefined}
      className={`flex w-full cursor-pointer items-start gap-2.5 rounded-cad px-2.5 py-2 text-left text-body ${rowClasses}`}
    >
      <span
        aria-hidden="true"
        className={`mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full text-small leading-none font-semibold ${markerClasses}`}
      >
        <StageMarker row={row} state={state} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className={`${selected ? 'font-semibold' : 'font-medium'} ${labelClasses}`}>
            {row.label}
          </span>
          {openComments === 0 ? null : (
            <span
              aria-label={counted(openComments, 'open comment')}
              title={counted(openComments, 'open comment')}
              className="flex shrink-0 items-center gap-1 text-small font-medium text-[var(--cad-ink-2)]"
            >
              <MessageSquare size={14} aria-hidden="true" />
              {openComments}
            </span>
          )}
        </span>
        {state === 'current' ? (
          <span className="block text-small text-[var(--cad-ink-2)]">{signal.label}</span>
        ) : null}
      </span>
    </button>
  )
}

/** @riviere-role ui-component */
export interface EpicStageRailProps {
  readonly rows: readonly PlanningStageRailRow[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentIsAbsent: boolean
  readonly selectedStage: PlanningStage | undefined
  readonly onSelectStage: (stage: PlanningStage) => void
  readonly onCollapse: () => void
}

/** @riviere-role ui-component */
export function EpicStageRail({
  rows,
  threads,
  agentIsAbsent,
  selectedStage,
  onSelectStage,
  onCollapse,
}: Readonly<EpicStageRailProps>): ReactElement {
  return (
    <nav aria-label="Planning stages" className="cad-panel w-[216px] shrink-0 p-2">
      <div className="flex items-center justify-between pb-1 pl-2.5">
        <h2 className="text-body font-semibold text-[var(--cad-ink)]">Stages</h2>
        <button
          type="button"
          onClick={onCollapse}
          aria-label="Hide the stages"
          title="Hide the stages"
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-cad text-[var(--cad-ink-2)] hover:bg-[var(--cad-neutral-tint)] hover:text-[var(--cad-ink)]"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
      </div>
      <ol className="m-0 list-none space-y-0.5 p-0">
        {rows.map((row) => (
          <li key={row.stage}>
            <StageRow
              row={row}
              openComments={openCommentsOn(threads, row.documentType)}
              agentIsAbsent={agentIsAbsent}
              selected={row.stage === selectedStage}
              onSelect={() => {
                onSelectStage(row.stage)
              }}
            />
          </li>
        ))}
      </ol>
    </nav>
  )
}
