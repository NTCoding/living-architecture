import type {
  PlanningBoard,
  PlanningBoardGrouping,
} from '@software-factory/kanban-boards-published-language'
import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CadCard,
  EmptyState,
  GlassPanel,
  SegmentedControl,
  StatusSignal,
} from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'

/** @riviere-role ui-page */
export function PlanningBoardPage(): ReactElement {
  const { client, refreshTick } = useFactoryRuntime()
  const navigate = useNavigate()
  const [grouping, setGrouping] = useState<PlanningBoardGrouping>('5-grouped')
  const [board, setBoard] = useState<PlanningBoard | null>(null)

  useEffect(() => {
    const tracker = { cancelled: false }
    void client.getPlanningBoard(grouping).then((nextBoard) => {
      if (!tracker.cancelled) {
        setBoard(nextBoard)
      }
    })
    return () => {
      tracker.cancelled = true
    }
  }, [client, grouping, refreshTick])

  const gridClass =
    grouping === '5-grouped'
      ? 'grid grid-cols-5 gap-2.5'
      : 'grid min-w-max grid-cols-[repeat(10,170px)] gap-2'

  return (
    <section aria-label="Planning Board">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <span className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5 font-[var(--cad-font-mono)] text-[10px] font-semibold text-[var(--cad-navy)]">
            VIEW // 02
          </span>
          <h1 className="font-[var(--cad-font-head)] text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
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

      {board === null ? (
        <GlassPanel elevated padding="md">
          <span className="font-[var(--cad-font-mono)] text-[11px] text-[var(--cad-ink-2)]">
            Loading planning columns…
          </span>
        </GlassPanel>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className={gridClass}>
            {board.columns.map((column) => (
              <GlassPanel key={column.id} padding="sm">
                <div className="mb-2.5 flex items-center justify-between border-b-2 border-b-[var(--cad-navy)] pb-2 font-[var(--cad-font-mono)] text-[11px] font-semibold uppercase">
                  <span>{column.label}</span>
                  <span>{column.cards.length}</span>
                </div>
                {column.cards.length === 0 ? (
                  <EmptyState title="Empty" description="No epics in this stage." />
                ) : (
                  column.cards.map((card) => (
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
                          card.updatedAt.slice(0, 10)
                        )
                      }
                      onClick={() => {
                        void navigate(`/epics/${card.slug}`)
                      }}
                    />
                  ))
                )}
              </GlassPanel>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
