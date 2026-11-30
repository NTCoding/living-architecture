import type {
  PlanningBoard,
  PlanningBoardGrouping,
} from '@software-factory/kanban-boards-published-language'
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

const COLUMN_DESCRIPTIONS: Readonly<Record<string, string>> = {
  discovery: 'Problem definition and solution exploration stages.',
  prd: 'Product Requirements Document drafting and approval stages.',
  architecture: 'Architecture drafting and approval stages.',
  delivery: 'Dogfooding and delivery plan stages.',
  tasks: 'Task breakdown before implementation begins.',
  'problem-definition': 'Stage 1 of 10: define the user problem and constraints.',
  'solution-exploration': 'Stage 2 of 10: compare candidate approaches.',
  'prd-drafting': 'Stage 3 of 10: draft the Product Requirements Document.',
  'prd-approval': 'Stage 4 of 10: director review and sign-off on the PRD.',
  'architecture-drafting': 'Stage 5 of 10: design the technical architecture.',
  'architecture-approval': 'Stage 6 of 10: director review and sign-off on the architecture.',
  dogfooding: 'Stage 7 of 10: validate the design with prototypes or early runs.',
  'delivery-planning': 'Stage 8 of 10: sequence milestones and rollout steps.',
  'task-creation': 'Stage 9 of 10: create GitHub milestone tickets from the delivery plan.',
  'planning-complete': 'Stage 10 of 10: all planning documents approved and tickets ready.',
}

function renderPlanningContent(
  board: PlanningBoard | null,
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
              title={COLUMN_DESCRIPTIONS[column.id]}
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
                        <span title={`Last updated ${updatedDate}`}>{`Updated ${updatedDate}`}</span>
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
  const { client, refreshTick, markServerOffline, markServerOnline } = useFactoryRuntime()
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
          setErrorMessage(
            error instanceof Error ? error.message : 'Unable to load planning board.',
          )
          markServerOffline()
        }
      })
    return () => {
      tracker.cancelled = true
    }
  }, [client, grouping, markServerOffline, markServerOnline, refreshTick, reloadTick])

  const gridClass =
    grouping === '5-grouped'
      ? 'grid grid-cols-5 gap-2.5'
      : 'grid min-w-max grid-cols-[repeat(10,230px)] gap-3'

  return (
    <section aria-label="Planning Board">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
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
            { value: '10-stage', label: 'ALL 10 STAGES' },
          ]}
        />
      </div>

      {renderPlanningContent(
        board,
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
