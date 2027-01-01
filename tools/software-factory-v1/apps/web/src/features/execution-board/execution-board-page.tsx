import type { ExecutionBoard } from '@software-factory/kanban-boards-published-language'
import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  EmptyState,
  ErrorNotice,
  LoadingState,
  Page,
  RetryNotice,
  SegmentedControl,
  SelectInput,
} from '../../design-system/primitives'
import { epicTitleOf, type EpicTitles } from './epic-titles'
import { ExecutionBoardColumns } from './execution-board-columns'
import { ExecutionBoardList } from './execution-board-list'
import { SelectedTicket } from './selected-ticket'
import { useExecutionBoard, type LoadedExecutionBoard } from './use-execution-board'

type ExecutionViewMode = 'board' | 'list'

function EpicFilter({
  epicSlugs,
  epicTitles,
  selectedSlug,
  onChange,
}: Readonly<{
  readonly epicSlugs: readonly string[]
  readonly epicTitles: EpicTitles
  readonly selectedSlug: string | undefined
  readonly onChange: (nextSlug: string) => void
}>): ReactElement {
  return (
    <SelectInput
      aria-label="Epic"
      value={selectedSlug ?? ''}
      onChange={(event) => {
        onChange(event.target.value)
      }}
    >
      <option value="">All epics</option>
      {epicSlugs.map((slug) => (
        <option key={slug} value={slug}>
          {epicTitleOf(epicTitles, slug)}
        </option>
      ))}
    </SelectInput>
  )
}

function isEmptyBoard(board: ExecutionBoard): boolean {
  return (
    board.ticketsToBuild.length === 0 && board.columns.every((column) => column.runs.length === 0)
  )
}

function BoardLoadStatus({
  loaded,
  empty,
  filtered,
}: Readonly<{
  readonly loaded: LoadedExecutionBoard
  readonly empty: boolean
  readonly filtered: boolean
}>): ReactElement | null {
  if (loaded.errorMessage !== undefined) {
    return (
      <RetryNotice
        title="The tickets did not load"
        message={loaded.errorMessage}
        onRetry={loaded.retry}
      />
    )
  }
  if (loaded.board?.issueTrackerUnavailableReason !== undefined) {
    return (
      <RetryNotice
        severity="warning"
        title="The factory can’t read GitHub"
        message={`${loaded.board.issueTrackerUnavailableReason} Until then, your open tickets are missing, and a finished ticket can still be here.`}
        onRetry={loaded.retry}
      />
    )
  }
  if (!empty) {
    return null
  }
  if (loaded.loading) {
    return <LoadingState label="Loading the tickets" />
  }
  return (
    <EmptyState
      title="No tickets"
      description={
        filtered
          ? 'This epic has no open tickets. Choose “All epics” to see the tickets of other epics.'
          : 'Tickets come here when the plan of an epic is complete.'
      }
    />
  )
}

/** @riviere-role ui-page */
export function ExecutionBoardPage(): ReactElement {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [viewMode, setViewMode] = useState<ExecutionViewMode>('board')
  const [startNotice, setStartNotice] = useState<string | undefined>(undefined)

  const epicFilter = searchParams.get('epic') ?? undefined
  const issueParam = searchParams.get('issue')
  const selectedIssue = issueParam === null ? undefined : Number(issueParam)
  const loaded = useExecutionBoard(epicFilter)
  const { board, epicTitles } = loaded
  const selectedRunId = loaded.allRuns.find((run) => run.issueNumber === selectedIssue)?.runId

  useEffect(() => {
    if (selectedRunId !== undefined) {
      void navigate(`/in-progress/${encodeURIComponent(selectedRunId)}`, { replace: true })
    }
  }, [navigate, selectedRunId])

  function changeParameter(name: 'epic' | 'issue', value: string): void {
    const nextParams = new URLSearchParams(searchParams)
    if (value === '') {
      nextParams.delete(name)
    } else {
      nextParams.set(name, value)
    }
    setSearchParams(nextParams)
  }

  const shownBoard = board === undefined || isEmptyBoard(board) ? undefined : board
  const selectedTicket = shownBoard?.ticketsToBuild.find(
    (ticket) => ticket.issueNumber === selectedIssue,
  )
  const ShownItems = viewMode === 'board' ? ExecutionBoardColumns : ExecutionBoardList

  return (
    <Page
      title="In progress"
      description="Start a ticket, and the agents write its plan, its code and its pull request."
      actions={
        <>
          <EpicFilter
            epicSlugs={loaded.epicSlugs}
            epicTitles={epicTitles}
            selectedSlug={epicFilter}
            onChange={(slug) => {
              changeParameter('epic', slug)
            }}
          />
          <SegmentedControl
            ariaLabel="Board or list"
            options={[
              { value: 'board', label: 'Board' },
              { value: 'list', label: 'List' },
            ]}
            value={viewMode}
            onValueChange={setViewMode}
          />
        </>
      }
    >
      {startNotice === undefined ? null : (
        <ErrorNotice severity="warning" title="The ticket started" message={startNotice} />
      )}

      {selectedTicket === undefined ? null : (
        <SelectedTicket
          key={selectedTicket.issueNumber}
          ticket={selectedTicket}
          settings={loaded.settings}
          onClose={(notice) => {
            setStartNotice(notice)
            changeParameter('issue', '')
          }}
        />
      )}

      <BoardLoadStatus
        loaded={loaded}
        empty={shownBoard === undefined}
        filtered={epicFilter !== undefined}
      />

      {shownBoard === undefined ? null : (
        <ShownItems
          board={shownBoard}
          epicTitles={epicTitles}
          onOpenRun={(runId) => {
            void navigate(`/in-progress/${encodeURIComponent(runId)}`)
          }}
          onOpenTicket={(issueNumber) => {
            changeParameter('issue', String(issueNumber))
          }}
        />
      )}
    </Page>
  )
}
