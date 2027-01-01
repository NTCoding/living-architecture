import type {
  AllEpicsBoard,
  AllEpicsCard,
} from '@software-factory/kanban-boards-published-language'
import { Plus } from 'lucide-react'
import { useCallback, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BoardColumn,
  Button,
  LoadingState,
  Page,
  RetryNotice,
} from '../../design-system/primitives'
import { absentAgentIn } from '../../runtime/absent-agent'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useFactoryReading } from '../../runtime/use-factory-reading'
import { useRuntimeReport } from '../../runtime/use-runtime-report'
import { EpicCard, isReadyToShip } from './epic-card'
import { NewEpicDialog } from './new-epic-dialog'

function EpicColumns({
  board,
  onRetry,
  onOpen,
}: Readonly<{
  readonly board: AllEpicsBoard
  readonly onRetry: () => void
  readonly onOpen: (epic: AllEpicsCard) => void
}>): ReactElement {
  const unavailableReason = board.issueTrackerUnavailableReason
  const runtimeReading = useRuntimeReport()
  const columns = [
    {
      title: 'Planning',
      epics: board.planning,
      emptyText: 'Create a new epic to start planning.',
    },
    {
      title: 'Backlog',
      epics: board.backlog,
      emptyText: 'An epic comes here when its plan is complete.',
    },
    {
      title: 'In progress',
      epics: board.inProgress,
      emptyText: 'An epic comes here when you start its first ticket.',
    },
  ]
  return (
    <>
      {unavailableReason === undefined ? null : (
        <RetryNotice
          severity="warning"
          title="The factory can’t read GitHub"
          message={`${unavailableReason} Until then, nobody knows which tickets are merged, and an epic with an open pull request can be in the backlog.`}
          onRetry={onRetry}
        />
      )}
      <div className="grid flex-1 grid-cols-[repeat(3,minmax(260px,1fr))] gap-5">
        {columns.map((column) => (
          <BoardColumn key={column.title} title={column.title} emptyText={column.emptyText}>
            {column.epics.map((epic) => (
              <EpicCard
                key={epic.slug}
                epic={epic}
                ticketsKnown={unavailableReason === undefined}
                agentIsAbsent={absentAgentIn(runtimeReading, epic.stage) !== undefined}
                onOpen={() => {
                  onOpen(epic)
                }}
              />
            ))}
          </BoardColumn>
        ))}
      </div>
    </>
  )
}

/** @riviere-role ui-page */
export function EpicsBoardPage(): ReactElement {
  const { client, notifyMutation } = useFactoryRuntime()
  const readOnly = useRuntimeReport()?.report.readOnly ?? false
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const read = useCallback(() => client.getAllEpicsBoard(), [client])
  const { value: board, errorMessage, retry } = useFactoryReading(read, 'The epics did not load.')

  return (
    <Page
      title="All epics"
      description="Every epic that you are planning or implementing."
      actions={
        <Button
          variant="primary"
          disabled={readOnly}
          title={readOnly ? 'The factory is read-only, so it refuses every change.' : undefined}
          onClick={() => {
            setCreating(true)
          }}
        >
          <Plus size={16} aria-hidden="true" />
          New epic
        </Button>
      }
    >
      {errorMessage !== undefined && board === undefined ? (
        <RetryNotice title="The epics did not load" message={errorMessage} onRetry={retry} />
      ) : null}
      {errorMessage === undefined && board === undefined ? (
        <LoadingState label="Loading the epics" />
      ) : null}
      {board === undefined ? null : (
        <EpicColumns
          board={board}
          onRetry={retry}
          onOpen={(epic) => {
            void navigate(
              epic.column === 'in-progress' && !isReadyToShip(epic)
                ? `/in-progress?epic=${encodeURIComponent(epic.slug)}`
                : `/epics/${epic.slug}`,
            )
          }}
        />
      )}
      {creating ? (
        <NewEpicDialog
          onClose={() => {
            setCreating(false)
          }}
          onCreated={(epicSlug) => {
            setCreating(false)
            notifyMutation()
            void navigate(`/epics/${epicSlug}`)
          }}
        />
      ) : null}
    </Page>
  )
}
