import type { ExecutionStepName } from '@software-factory/execution-telemetry-published-language'
import type {
  AllEpicsBoard,
  AllEpicsCard,
} from '@software-factory/kanban-boards-published-language'
import type { PlanningStage } from '@software-factory/planning-published-language'
import { useCallback, useState, type ReactElement, type SyntheticEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  CadCard,
  EmptyState,
  ErrorNotice,
  FlowNodeStrip,
  type FlowNodeItem,
  GlassPanel,
  Modal,
  StatusSignal,
} from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useFactoryReading } from '../../runtime/use-factory-reading'
import { useRuntimeReport } from '../../runtime/use-runtime-report'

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
  prd: 2,
  architecture: 3,
  dogfooding: 4,
  'delivery-planning': 5,
  'task-creation': 5,
  'planning-complete': 6,
}

const TICKET_NODE_LABELS = ['SET', 'PLN', 'IMP', 'PR', 'REV', 'HUM'] as const

const STEP_TO_NODE_INDEX: Readonly<Record<ExecutionStepName, number>> = {
  setup: 0,
  plan: 1,
  implement: 2,
  'ai-review': 4,
  fix: 4,
  'github-checks': 4,
  'human-review': 5,
}

function buildTicketFlowNodes(card: AllEpicsCard): readonly FlowNodeItem[] {
  const activeIndex = card.currentStep === undefined ? -1 : STEP_TO_NODE_INDEX[card.currentStep]
  return TICKET_NODE_LABELS.map((label, index) => {
    if (index < activeIndex) {
      return { label, state: 'completed' }
    }
    if (index > activeIndex) {
      return { label, state: 'pending' }
    }
    return { label, state: card.needsAttention ? 'needs-attention' : 'active' }
  })
}

function buildCardFlowNodes(card: AllEpicsCard): readonly FlowNodeItem[] {
  if (card.column === 'in-progress') {
    return buildTicketFlowNodes(card)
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

function resolveCardStatusLabel(card: AllEpicsCard): string | undefined {
  if (card.column === 'in-progress') {
    return `${String(card.activeRunCount)} ACTIVE`
  }
  return undefined
}

function resolveCardStatusTone(card: AllEpicsCard): SignalTone {
  if (card.needsAttention) {
    return 'crimson'
  }
  return 'cobalt'
}

function footerLeftOf(card: AllEpicsCard, ticketsKnown: boolean): string {
  if (card.column === 'planning') {
    return `${String(card.openThreadCount)} open threads`
  }
  return ticketsKnown
    ? `${String(card.mergedTicketCount)}/${String(card.totalTicketCount)} merged`
    : `Tickets: ${String(card.totalTicketCount)}`
}

function renderCard(card: AllEpicsCard, ticketsKnown: boolean, onOpen: () => void): ReactElement {
  const statusLabel = resolveCardStatusLabel(card)
  const statusTone = resolveCardStatusTone(card)
  const updatedDate = card.updatedAt.slice(0, 10)
  const footerRight =
    card.column === 'in-progress' ? (
      `${String(card.activeRunCount)} active runs`
    ) : (
      <span title={`Last updated ${updatedDate}`}>{`Updated ${updatedDate}`}</span>
    )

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
          label={footerLeftOf(card, ticketsKnown)}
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
  ticketsKnown,
  onSelectCard,
}: Readonly<{
  readonly title: string
  readonly accentClass: string
  readonly cards: readonly AllEpicsCard[]
  readonly emptyMessage: string
  readonly ticketsKnown: boolean
  readonly onSelectCard: (card: AllEpicsCard) => void
}>): ReactElement {
  return (
    <GlassPanel padding="sm">
      <div
        className={`mb-2.5 flex items-center justify-between border-b-2 pb-2 font-mono text-[11px] font-semibold uppercase ${accentClass}`}
      >
        <span>{title}</span>
        <span>{cards.length}</span>
      </div>
      {cards.length === 0 ? (
        <EmptyState title="No epics" description={emptyMessage} />
      ) : (
        cards.map((card) => renderCard(card, ticketsKnown, () => onSelectCard(card)))
      )}
    </GlassPanel>
  )
}

function renderBoardBody(
  board: AllEpicsBoard | undefined,
  loadError: string | undefined,
  onRetry: () => void,
  onSelectCard: (card: AllEpicsCard) => void,
): ReactElement {
  if (loadError !== undefined && board === undefined) {
    return (
      <ErrorNotice
        title="All Epics board failed to load"
        message={loadError}
        action={
          <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        }
      />
    )
  }
  if (board === undefined) {
    return (
      <GlassPanel elevated padding="md">
        <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">Loading active epics…</span>
      </GlassPanel>
    )
  }
  const unavailableReason = board.issueTrackerUnavailableReason
  const ticketsKnown = unavailableReason === undefined
  return (
    <>
      {ticketsKnown ? null : (
        <div className="mb-3">
          <ErrorNotice
            severity="warning"
            title="GitHub gives no answer"
            message={`The merged tickets are missing, and an epic with an open pull request can be in the backlog. ${unavailableReason}`}
          />
        </div>
      )}
      <div className="grid grid-cols-3 gap-3">
        <BoardColumn
          title="01 · Planning"
          accentClass="border-b-[var(--cad-navy)]"
          cards={board.planning}
          emptyMessage="Start a new epic from planning."
          ticketsKnown={ticketsKnown}
          onSelectCard={onSelectCard}
        />
        <BoardColumn
          title="02 · Backlog"
          accentClass="border-b-[var(--cad-blue)]"
          cards={board.backlog}
          emptyMessage="Epics with completed specs appear here."
          ticketsKnown={ticketsKnown}
          onSelectCard={onSelectCard}
        />
        <BoardColumn
          title="03 · In Progress"
          accentClass="border-b-[var(--cad-teal)]"
          cards={board.inProgress}
          emptyMessage="No active Mastra execution runs."
          ticketsKnown={ticketsKnown}
          onSelectCard={onSelectCard}
        />
      </div>
    </>
  )
}

/** @riviere-role ui-page */
export function EpicsBoardPage(): ReactElement {
  const { client, notifyMutation } = useFactoryRuntime()
  const readOnly = useRuntimeReport()?.report.readOnly ?? false
  const navigate = useNavigate()
  const [modalOpen, setModalOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const read = useCallback(() => client.getAllEpicsBoard(), [client])
  const {
    value: board,
    errorMessage: loadError,
    retry,
  } = useFactoryReading(read, 'Unable to load epics board.')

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
      <div className="mb-3.5">
        <GlassPanel padding="sm">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
                All Epics
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                disabled={readOnly}
                title={
                  readOnly ? 'The factory is read-only, so it refuses every change.' : undefined
                }
                onClick={() => {
                  setFormError(null)
                  setModalOpen(true)
                }}
              >
                + New Epic
              </Button>
            </div>
          </div>
        </GlassPanel>
      </div>

      {renderBoardBody(board, loadError, retry, (card) => {
        void navigate(card.column === 'in-progress' ? '/in-progress' : `/epics/${card.slug}`)
      })}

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
              className="mb-1 block font-mono text-[10.5px] font-semibold text-[var(--cad-ink-2)] uppercase"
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
              className="mb-1 block font-mono text-[10.5px] font-semibold text-[var(--cad-ink-2)] uppercase"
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
            <div className="font-mono text-[11px] font-semibold text-[var(--cad-crimson-ink)]">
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
