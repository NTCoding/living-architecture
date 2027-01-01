import type { ShippedArchive } from '@software-factory/kanban-boards-published-language'
import { useCallback, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  counted,
  DataTable,
  EmptyState,
  ErrorNotice,
  LoadingState,
  Page,
  RetryNotice,
} from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useFactoryReading } from '../../runtime/use-factory-reading'

const COLUMNS = [
  { id: 'epic', label: 'Epic', width: '60%' },
  { id: 'code', label: 'Number', width: '18%' },
  { id: 'tickets', label: 'Merged tickets', width: '22%' },
]

type ShippedEpic = ShippedArchive['epics'][number]

/** The last finished epic is first. "Phase 9" comes before "Phase 10" on the same day. */
function lastFinishedFirst(first: ShippedEpic, second: ShippedEpic): number {
  const byDay = second.updatedAt.slice(0, 10).localeCompare(first.updatedAt.slice(0, 10))
  return byDay === 0 ? first.title.localeCompare(second.title, 'en', { numeric: true }) : byDay
}

function mergedTickets(epic: ShippedEpic): string {
  return epic.totalTicketCount === 0
    ? 'No tickets'
    : `${String(epic.mergedTicketCount)} of ${String(epic.totalTicketCount)}`
}

function ShippedEpics({
  archive,
  onOpen,
}: Readonly<{
  readonly archive: ShippedArchive
  readonly onOpen: (epicSlug: string) => void
}>): ReactElement {
  const unavailableReason = archive.issueTrackerUnavailableReason
  if (archive.epics.length === 0) {
    return (
      <EmptyState
        title="No shipped epics yet"
        description="When every ticket of an epic is merged, mark the epic as shipped. It comes here then."
      />
    )
  }
  return (
    <>
      {unavailableReason === undefined ? null : (
        <ErrorNotice
          severity="warning"
          title="The factory can’t read GitHub"
          message={`The numbers of merged tickets are missing. ${unavailableReason}`}
        />
      )}
      <DataTable
        title={counted(archive.epics.length, 'shipped epic')}
        columns={COLUMNS}
        rows={archive.epics.toSorted(lastFinishedFirst).map((epic) => ({
          key: epic.slug,
          onOpen: () => {
            onOpen(epic.slug)
          },
          cells: {
            epic: epic.title,
            code: epic.code,
            tickets: unavailableReason === undefined ? mergedTickets(epic) : 'Unknown',
          },
        }))}
      />
    </>
  )
}

/** @riviere-role ui-page */
export function ShippedArchivePage(): ReactElement {
  const { client } = useFactoryRuntime()
  const navigate = useNavigate()
  const read = useCallback(() => client.getShippedArchive(), [client])
  const {
    value: archive,
    errorMessage,
    retry,
  } = useFactoryReading(read, 'The shipped epics did not load.')

  return (
    <Page title="Shipped" description="The epics that you finished, with their planning documents.">
      {errorMessage !== undefined && archive === undefined ? (
        <RetryNotice
          title="The shipped epics did not load"
          message={errorMessage}
          onRetry={retry}
        />
      ) : null}
      {errorMessage === undefined && archive === undefined ? (
        <LoadingState label="Loading the shipped epics" />
      ) : null}
      {archive === undefined ? null : (
        <ShippedEpics
          archive={archive}
          onOpen={(epicSlug) => {
            void navigate(`/epics/${epicSlug}`)
          }}
        />
      )}
    </Page>
  )
}
