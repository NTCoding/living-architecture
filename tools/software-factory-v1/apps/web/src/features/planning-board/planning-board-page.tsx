import type {
  PlanningBoard,
  PlanningBoardCard,
  PlanningBoardColumn,
  PlanningBoardGrouping,
} from '@software-factory/kanban-boards-published-language'
import {
  PLANNING_REQUEST_NAMES,
  PLANNING_STAGE_NAMES,
} from '@software-factory/planning-published-language'
import { useCallback, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BoardColumn,
  CadCard,
  counted,
  DateText,
  LoadingState,
  Page,
  RetryNotice,
  SegmentedControl,
  StatusSignal,
} from '../../design-system/primitives'
import { absentAgentIn, waitingForAgentLabel } from '../../runtime/absent-agent'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useFactoryReading } from '../../runtime/use-factory-reading'
import { useRuntimeReport } from '../../runtime/use-runtime-report'

const GRID_CLASSES: Readonly<Record<PlanningBoardGrouping, string>> = {
  '5-grouped': 'grid-cols-[repeat(5,minmax(170px,1fr))]',
  'stage-by-stage': 'grid-cols-[repeat(4,minmax(200px,1fr))]',
}

function newsOf(card: PlanningBoardCard): string | undefined {
  if (card.unreadAgentEditCount > 0) {
    return counted(card.unreadAgentEditCount, 'change by the agent', 'changes by the agent')
  }
  return card.openThreadCount > 0 ? counted(card.openThreadCount, 'open comment') : undefined
}

/** What the person has to do, if anything. */
function requestOf(card: PlanningBoardCard, agentIsAbsent: boolean): string | undefined {
  if (card.request !== undefined) {
    return PLANNING_REQUEST_NAMES[card.request]
  }
  return waitingForAgentLabel(agentIsAbsent)
}

function PlanningCard({
  card,
  column,
  agentIsAbsent,
  onOpen,
}: Readonly<{
  readonly card: PlanningBoardCard
  readonly column: PlanningBoardColumn
  readonly agentIsAbsent: boolean
  readonly onOpen: () => void
}>): ReactElement {
  const request = requestOf(card, agentIsAbsent)
  return (
    <CadCard
      code={card.code}
      title={card.title}
      summary={column.stages.length > 1 ? PLANNING_STAGE_NAMES[card.stage] : undefined}
      footerLeft={
        <>
          Updated <DateText iso={card.updatedAt} />
        </>
      }
      footerRight={newsOf(card)}
      onClick={onOpen}
    >
      {request === undefined ? undefined : <StatusSignal label={request} tone="amber" />}
    </CadCard>
  )
}

function PlanningColumns({
  board,
  onOpen,
}: Readonly<{
  readonly board: PlanningBoard
  readonly onOpen: (epicSlug: string) => void
}>): ReactElement {
  const runtimeReading = useRuntimeReport()
  return (
    <div className={`grid flex-1 gap-3 ${GRID_CLASSES[board.grouping]}`}>
      {board.columns.map((column) => (
        <BoardColumn key={column.id} title={column.label} emptyText="No epics">
          {column.cards.map((card) => (
            <PlanningCard
              key={card.slug}
              card={card}
              column={column}
              agentIsAbsent={absentAgentIn(runtimeReading, card.stage) !== undefined}
              onOpen={() => {
                onOpen(card.slug)
              }}
            />
          ))}
        </BoardColumn>
      ))}
    </div>
  )
}

/** @riviere-role ui-page */
export function PlanningBoardPage(): ReactElement {
  const { client } = useFactoryRuntime()
  const navigate = useNavigate()
  const [grouping, setGrouping] = useState<PlanningBoardGrouping>('5-grouped')
  const read = useCallback(() => client.getPlanningBoard(grouping), [client, grouping])
  const {
    value: board,
    errorMessage,
    retry,
  } = useFactoryReading(read, 'The planning board did not load.')

  return (
    <Page
      title="Planning"
      description="Every epic that is being planned, by stage."
      actions={
        <SegmentedControl
          ariaLabel="Columns of the board"
          value={grouping}
          onValueChange={setGrouping}
          options={[
            { value: '5-grouped', label: 'Grouped' },
            { value: 'stage-by-stage', label: 'All stages' },
          ]}
        />
      }
    >
      {errorMessage !== undefined && board === undefined ? (
        <RetryNotice
          title="The planning board did not load"
          message={errorMessage}
          onRetry={retry}
        />
      ) : null}
      {errorMessage === undefined && board === undefined ? (
        <LoadingState label="Loading the planning board" />
      ) : null}
      {board === undefined ? null : (
        <PlanningColumns
          board={board}
          onOpen={(epicSlug) => {
            void navigate(`/epics/${epicSlug}`)
          }}
        />
      )}
    </Page>
  )
}
