import {
  PLANNING_BOARD_GROUPINGS,
  type PlanningBoard,
  type PlanningBoardGrouping,
} from '@software-factory/kanban-boards-published-language'
import { PLANNING_STAGES, type PlanningStage } from '@software-factory/planning-published-language'
import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  CadCard,
  EmptyState,
  ErrorNotice,
  GlassPanel,
  SegmentedControl,
  StatusSignal,
} from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'

const STAGE_DESCRIPTIONS: Readonly<Record<PlanningStage, string>> = {
  'problem-definition': 'Stage 1 of 8: define the user problem and constraints.',
  'solution-exploration': 'Stage 2 of 8: compare candidate approaches.',
  prd: 'Stage 3 of 8: draft and approve the Product Requirements Document.',
  architecture: 'Stage 4 of 8: design and approve the technical architecture.',
  dogfooding: 'Stage 5 of 8: validate the design with prototypes or early runs.',
  'delivery-planning': 'Stage 6 of 8: sequence milestones and rollout steps.',
  'task-creation': 'Stage 7 of 8: create GitHub milestone tickets from the delivery plan.',
  'planning-complete': 'Stage 8 of 8: all planning documents approved and tickets ready.',
}

const GROUPED_DESCRIPTIONS: Readonly<Record<string, string>> = {
  discovery: 'Problem definition and solution exploration stages.',
  prd: 'The Product Requirements Document stage.',
  architecture: 'The architecture stage.',
  delivery: 'Dogfooding and delivery plan stages.',
  tasks: 'Task breakdown before implementation begins.',
}

function parsePlanningStage(columnId: string): PlanningStage | undefined {
  return PLANNING_STAGES.find((stage) => stage === columnId)
}

function isPlanningBoardGrouping(value: string): value is PlanningBoardGrouping {
  return PLANNING_BOARD_GROUPINGS.some((grouping) => grouping === value)
}

function resolveColumnDescription(grouping: string, columnId: string): string | undefined {
  if (isPlanningBoardGrouping(grouping) && grouping === '5-grouped') {
    return GROUPED_DESCRIPTIONS[columnId]
  }
  const stage = parsePlanningStage(columnId)
  return stage === undefined ? undefined : STAGE_DESCRIPTIONS[stage]
}

function renderPlanningContent(
  board: PlanningBoard | null,
  grouping: PlanningBoardGrouping,
  errorMessage: string | undefined,
  gridClass: string,
  onRetry: () => void,
  onSelectEpic: (slug: string) => void,
): ReactElement {
  if (errorMessage !== undefined && board === null) {
    return (
      <ErrorNotice
        title="Planning board failed to load"
        message={errorMessage}
        action={
          <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        }
      />
    )
  }
  if (board === null) {
    return (
      <GlassPanel elevated padding="md">
        <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">
          Loading planning columns…
        </span>
      </GlassPanel>
    )
  }
  return (
    <div className="overflow-x-auto pb-2">
      <div className={gridClass}>
        {board.columns.map((column) => (
          <GlassPanel key={column.id} padding="sm">
            <div
              title={resolveColumnDescription(grouping, column.id)}
              className="mb-2.5 flex items-center justify-between gap-2 border-b-2 border-b-[var(--cad-navy)] pb-2 font-mono text-[11px] font-semibold uppercase"
            >
              <span>{column.label}</span>
              <span>{column.cards.length}</span>
            </div>
            {column.cards.length === 0 ? (
              <EmptyState title="Empty" description="No epics in this stage." />
            ) : (
              column.cards.map((card) => {
                const updatedDate = card.updatedAt.slice(0, 10)
                return (
                  <CadCard
                    key={card.slug}
                    code={card.code}
                    statusLabel={card.stage}
                    statusTone={card.stage.includes('approval') ? 'amber' : 'cobalt'}
                    title={card.title}
                    summary={card.summary}
                    footerLeft={
                      <StatusSignal
                        tone="cobalt"
                        label={`${String(card.openThreadCount)} threads`}
                      />
                    }
                    footerRight={
                      card.unreadAgentEditCount > 0 ? (
                        <StatusSignal
                          tone="teal"
                          label={`${String(card.unreadAgentEditCount)} edits`}
                        />
                      ) : (
                        <span
                          title={`Last updated ${updatedDate}`}
                        >{`Updated ${updatedDate}`}</span>
                      )
                    }
                    onClick={() => {
                      onSelectEpic(card.slug)
                    }}
                  />
                )
              })
            )}
          </GlassPanel>
        ))}
      </div>
    </div>
  )
}

/** @riviere-role ui-page */
export function PlanningBoardPage(): ReactElement {
  const { client, refreshTick, reportFailedRead, markServerOnline } = useFactoryRuntime()
  const navigate = useNavigate()
  const [grouping, setGrouping] = useState<PlanningBoardGrouping>('5-grouped')
  const [board, setBoard] = useState<PlanningBoard | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    const tracker = { cancelled: false }
    void client
      .getPlanningBoard(grouping)
      .then((nextBoard) => {
        if (!tracker.cancelled) {
          setBoard(nextBoard)
          setErrorMessage(undefined)
          markServerOnline()
        }
      })
      .catch((error: unknown) => {
        if (!tracker.cancelled) {
          setErrorMessage(error instanceof Error ? error.message : 'Unable to load planning board.')
          reportFailedRead(error)
        }
      })
    return () => {
      tracker.cancelled = true
    }
  }, [client, grouping, reportFailedRead, markServerOnline, refreshTick, reloadTick])

  const gridClass =
    grouping === '5-grouped'
      ? 'grid grid-cols-5 gap-2.5'
      : 'grid min-w-max grid-cols-[repeat(10,230px)] gap-3'

  return (
    <section aria-label="Planning Board">
      <div className="mb-3.5">
        <GlassPanel padding="sm">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
                Planning Board
              </h1>
            </div>
            <SegmentedControl
              ariaLabel="Planning stage grouping"
              value={grouping}
              onValueChange={setGrouping}
              options={[
                { value: '5-grouped', label: '5 GROUPED' },
                { value: 'stage-by-stage', label: 'ALL STAGES' },
              ]}
            />
          </div>
        </GlassPanel>
      </div>

      {renderPlanningContent(
        board,
        grouping,
        errorMessage,
        gridClass,
        () => {
          setErrorMessage(undefined)
          setReloadTick((previous) => previous + 1)
        },
        (slug) => {
          void navigate(`/epics/${slug}`)
        },
      )}
    </section>
  )
}
