import type { ShippedArchive } from '@software-factory/kanban-boards-published-language'
import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  DataTable,
  EmptyState,
  ErrorNotice,
  GlassPanel,
  StatusSignal,
} from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'

function renderArchiveContent(
  archive: ShippedArchive | null,
  errorMessage: string | undefined,
  onRetry: () => void,
  onSelect: (slug: string) => void,
): ReactElement {
  if (errorMessage !== undefined && archive === null) {
    return (
      <ErrorNotice
        title="Shipped archive failed to load"
        message={errorMessage}
        action={
          <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        }
      />
    )
  }
  if (archive === null) {
    return (
      <GlassPanel elevated padding="md">
        <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">
          Loading shipped archive…
        </span>
      </GlassPanel>
    )
  }
  if (archive.epics.length === 0) {
    return (
      <EmptyState
        title="No shipped epics yet"
        description="Completed initiatives move into this permanent archive once marked shipped."
      />
    )
  }
  const unavailableReason = archive.issueTrackerUnavailableReason
  return (
    <>
      {unavailableReason === undefined ? null : (
        <div className="mb-3">
          <ErrorNotice
            severity="warning"
            title="GitHub gives no answer"
            message={`The numbers of merged tickets are missing. ${unavailableReason}`}
          />
        </div>
      )}
      <DataTable
        headerLeft="COMPLETED INITIATIVES"
        headerRight="ARCHIVED PRDS"
        rows={archive.epics.map((entry) => ({
          key: entry.slug,
          primary: (
            <span>
              <span className="mr-2 font-mono text-[11px] text-[var(--cad-ink-2)]">
                {entry.code}
              </span>
              <strong className="text-[var(--cad-ink)]">{entry.title}</strong>
              {entry.totalTicketCount === 0 || unavailableReason !== undefined ? null : (
                <span className="ml-2 font-mono text-[11px] text-[var(--cad-ink-2)]">
                  {`${String(entry.mergedTicketCount)}/${String(entry.totalTicketCount)} tickets merged`}
                </span>
              )}
            </span>
          ),
          secondary: <StatusSignal tone="teal" label="SHIPPED · PRD.md" />,
          onClick: () => {
            onSelect(entry.slug)
          },
        }))}
      />
    </>
  )
}

/** @riviere-role ui-page */
export function ShippedArchivePage(): ReactElement {
  const { client, refreshTick, reportFailedRead, markServerOnline } = useFactoryRuntime()
  const navigate = useNavigate()
  const [archive, setArchive] = useState<ShippedArchive | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    const tracker = { cancelled: false }
    void client
      .getShippedArchive()
      .then((nextArchive) => {
        if (!tracker.cancelled) {
          setArchive(nextArchive)
          setErrorMessage(undefined)
          markServerOnline()
        }
      })
      .catch((error: unknown) => {
        if (!tracker.cancelled) {
          setErrorMessage(
            error instanceof Error ? error.message : 'Unable to load shipped archive.',
          )
          reportFailedRead(error)
        }
      })
    return () => {
      tracker.cancelled = true
    }
  }, [client, reportFailedRead, markServerOnline, refreshTick, reloadTick])

  return (
    <section aria-label="Shipped Epics">
      <div className="mb-3.5">
        <GlassPanel padding="sm">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
                Shipped Epics
              </h1>
            </div>
          </div>
        </GlassPanel>
      </div>

      {renderArchiveContent(
        archive,
        errorMessage,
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
