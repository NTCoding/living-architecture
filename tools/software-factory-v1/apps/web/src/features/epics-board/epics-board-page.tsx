import type {
  AllEpicsBoard,
  AllEpicsCard,
} from '@software-factory/kanban-boards-published-language'
import type { PlanningStage } from '@software-factory/planning-published-language'
import { useEffect, useState, type ReactElement, type SyntheticEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  CadCard,
  EmptyState,
  FlowNodeStrip,
  type FlowNodeItem,
  GlassPanel,
  Modal,
  StatusSignal,
} from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { useFactoryRuntime } from '../../runtime/factory-context'

const PLANNING_NODE_LABELS = [
  { key: 'problem-definition', label: 'PROB' },
  { key: 'solution-exploration', label: 'EXPL' },
  { key: 'prd', label: 'PRD' },
  { key: 'architecture', label: 'ARCH' },
  { key: 'dogfooding', label: 'DOG' },
  { key: 'delivery', label: 'DEL' },
] as const

const STAGE_TO_NODE_INDEX: Readonly<Record<PlanningStage, number>> = {
  'problem-definition': 0,
  'solution-exploration': 1,
  'prd-drafting': 2,
  'prd-approval': 2,
  'architecture-drafting': 3,
  'architecture-approval': 3,
  dogfooding: 4,
  'delivery-planning': 5,
  'task-creation': 5,
  'planning-complete': 6,
}

const STAGE_DISPLAY: Readonly<Record<PlanningStage, string>> = {
  'problem-definition': 'STAGE 1/10 · PROBLEM',
  'solution-exploration': 'STAGE 2/10 · EXPLORATION',
  'prd-drafting': 'STAGE 3/10 · PRD DRAFT',
  'prd-approval': 'STAGE 4/10 · PRD APPROVAL',
  'architecture-drafting': 'STAGE 5/10 · ARCH DRAFT',
  'architecture-approval': 'STAGE 6/10 · ARCH APPROVAL',
  dogfooding: 'STAGE 7/10 · DOGFOODING',
  'delivery-planning': 'STAGE 8/10 · DELIVERY',
  'task-creation': 'STAGE 9/10 · TASKS',
  'planning-complete': 'STAGE 10/10 · COMPLETE',
}

function buildCardFlowNodes(card: AllEpicsCard): readonly FlowNodeItem[] {
  if (card.column === 'in-progress') {
    return [
      { label: 'SET', state: 'completed' },
      { label: 'PLN', state: 'completed' },
      { label: 'IMP', state: card.hasAnomaly ? 'completed' : 'active' },
      { label: 'PR', state: card.hasAnomaly ? 'completed' : 'pending' },
      { label: 'REV', state: card.hasAnomaly ? 'anomaly' : 'pending' },
      { label: 'HUM', state: 'pending' },
    ]
  }
  const activeIndex = STAGE_TO_NODE_INDEX[card.stage]
  return PLANNING_NODE_LABELS.map((node, index) => {
    if (index < activeIndex) {
      return { label: node.label, state: 'completed' }
    }
    if (index === activeIndex) {
      return { label: node.label, state: 'active' }
    }
    return { label: node.label, state: 'pending' }
  })
}

function resolveCardStatusLabel(card: AllEpicsCard): string {
  if (card.column === 'in-progress') {
    return card.anomalyLabel ?? `${String(card.activeRunCount)} ACTIVE`
  }
  if (card.column === 'backlog') {
    return `READY · ${String(card.totalTicketCount)} ISSUES`
  }
  return STAGE_DISPLAY[card.stage]
}

function resolveCardStatusTone(card: AllEpicsCard): SignalTone {
  if (card.hasAnomaly) {
    return 'crimson'
  }
  if (card.column === 'backlog') {
    return 'teal'
  }
  return 'cobalt'
}

function renderCard(card: AllEpicsCard, onOpen: () => void): ReactElement {
  const statusLabel = resolveCardStatusLabel(card)
  const statusTone = resolveCardStatusTone(card)
  const footerLeft =
    card.column === 'planning'
      ? `${String(card.openThreadCount)} open threads`
      : `${String(card.mergedTicketCount)}/${String(card.totalTicketCount)} merged`
  const footerRight =
    card.column === 'in-progress'
      ? `${String(card.activeRunCount)} active runs`
      : card.updatedAt.slice(0, 10)

  return (
    <CadCard
      key={card.slug}
      code={card.code}
      statusLabel={statusLabel}
      statusTone={statusTone}
      title={card.title}
      summary={card.summary}
      footerLeft={
        <StatusSignal
          tone={card.column === 'planning' && card.openThreadCount > 0 ? 'cobalt' : 'teal'}
          label={footerLeft}
        />
      }
      footerRight={footerRight}
      onClick={onOpen}
    >
      <FlowNodeStrip nodes={buildCardFlowNodes(card)} />
    </CadCard>
  )
}

function BoardColumn({
  title,
  accentClass,
  cards,
  emptyMessage,
  onSelectCard,
}: Readonly<{
  readonly title: string
  readonly accentClass: string
  readonly cards: readonly AllEpicsCard[]
  readonly emptyMessage: string
  readonly onSelectCard: (card: AllEpicsCard) => void
}>): ReactElement {
  return (
    <GlassPanel padding="sm">
      <div
        className={`mb-2.5 flex items-center justify-between border-b-2 pb-2 font-[var(--cad-font-mono)] text-[11px] font-semibold uppercase ${accentClass}`}
      >
        <span>{title}</span>
        <span>{cards.length}</span>
      </div>
      {cards.length === 0 ? (
        <EmptyState title="No epics" description={emptyMessage} />
      ) : (
        cards.map((card) => renderCard(card, () => onSelectCard(card)))
      )}
    </GlassPanel>
  )
}

/** @riviere-role ui-page */
export function EpicsBoardPage(): ReactElement {
  const { client, refreshTick, notifyMutation } = useFactoryRuntime()
  const navigate = useNavigate()
  const [board, setBoard] = useState<AllEpicsBoard | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    const tracker = { cancelled: false }
    void client.getAllEpicsBoard().then((nextBoard) => {
      if (!tracker.cancelled) {
        setBoard(nextBoard)
      }
    })
    return () => {
      tracker.cancelled = true
    }
  }, [client, refreshTick])

  async function handleCreateEpic(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const trimmedTitle = title.trim()
    const trimmedSummary = summary.trim()
    if (trimmedTitle.length === 0 || trimmedSummary.length === 0) {
      setFormError('Title and summary are required.')
      return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      const created = await client.createEpic({
        title: trimmedTitle,
        summary: trimmedSummary,
      })
      notifyMutation()
      setModalOpen(false)
      setTitle('')
      setSummary('')
      void navigate(`/epics/${created.slug}`)
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Failed to create epic.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section aria-label="All Epics">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <span className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5 font-[var(--cad-font-mono)] text-[10px] font-semibold text-[var(--cad-navy)]">
            VIEW // 01
          </span>
          <h1 className="font-[var(--cad-font-head)] text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
            All Epics
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              void navigate('/in-progress')
            }}
          >
            Execution Timelines
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setFormError(null)
              setModalOpen(true)
            }}
          >
            + New Epic
          </Button>
        </div>
      </div>

      {board === null ? (
        <GlassPanel elevated padding="md">
          <span className="font-[var(--cad-font-mono)] text-[11px] text-[var(--cad-ink-2)]">
            Loading active epics…
          </span>
        </GlassPanel>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          <BoardColumn
            title="01 · Planning"
            accentClass="border-b-[var(--cad-navy)]"
            cards={board.planning}
            emptyMessage="Start a new epic from planning."
            onSelectCard={(card) => {
              void navigate(`/epics/${card.slug}`)
            }}
          />
          <BoardColumn
            title="02 · Backlog"
            accentClass="border-b-[var(--cad-blue)]"
            cards={board.backlog}
            emptyMessage="Epics with completed specs appear here."
            onSelectCard={(card) => {
              void navigate(`/epics/${card.slug}`)
            }}
          />
          <BoardColumn
            title="03 · In Progress"
            accentClass="border-b-[var(--cad-teal)]"
            cards={board.inProgress}
            emptyMessage="No active Mastra execution runs."
            onSelectCard={() => {
              void navigate('/in-progress')
            }}
          />
        </div>
      )}

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="New Planning Epic"
        description="Creates an epic scaffold with all six living planning documents."
      >
        <form onSubmit={(event) => void handleCreateEpic(event)} className="space-y-3">
          <div>
            <label
              htmlFor="new-epic-title"
              className="mb-1 block font-[var(--cad-font-mono)] text-[10.5px] font-semibold text-[var(--cad-ink-2)] uppercase"
            >
              Title
            </label>
            <input
              id="new-epic-title"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value)
              }}
              placeholder="e.g. Incremental Role Cache"
              className="w-full rounded-cad border border-[var(--cad-line)] bg-white px-3 py-2 text-[13px] text-[var(--cad-ink)]"
            />
          </div>
          <div>
            <label
              htmlFor="new-epic-summary"
              className="mb-1 block font-[var(--cad-font-mono)] text-[10.5px] font-semibold text-[var(--cad-ink-2)] uppercase"
            >
              Summary
            </label>
            <textarea
              id="new-epic-summary"
              rows={3}
              value={summary}
              onChange={(event) => {
                setSummary(event.target.value)
              }}
              placeholder="Concise statement of scope and outcome."
              className="w-full rounded-cad border border-[var(--cad-line)] bg-white px-3 py-2 text-[13px] text-[var(--cad-ink)]"
            />
          </div>
          {formError === null ? null : (
            <div className="font-[var(--cad-font-mono)] text-[11px] font-semibold text-[var(--cad-crimson)]">
              {formError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="secondary"
              onClick={() => {
                setModalOpen(false)
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Creating…' : 'Create Epic'}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  )
}
