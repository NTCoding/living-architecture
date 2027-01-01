import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  DetailList,
  EmptyState,
  InlineCode,
  LoadingState,
  Page,
  RetryNotice,
  StatusSignal,
  type DetailListItem,
} from '../../design-system/primitives'
import { epicTitleOf, type EpicTitles } from './epic-titles'
import { RunNextStep } from './run-next-step'
import { runStatusSignal } from './run-status-signal'
import { RunSteps } from './run-steps'
import { RunTelemetryTabs } from './run-telemetry-tabs'
import { formatDuration } from './timeline-scale'
import { useRunDetails } from './use-run-details'

const LINK_CLASSES = 'text-[var(--cad-blue-ink)] hover:underline'

function BackToBoard(): ReactElement {
  return (
    <Link
      to="/in-progress"
      className={`inline-flex items-center gap-1.5 font-medium ${LINK_CLASSES}`}
    >
      <ArrowLeft size={16} aria-hidden="true" />
      In progress
    </Link>
  )
}

function GitHubLink({
  url,
  children,
}: Readonly<{ readonly url: string | undefined; readonly children: ReactNode }>): ReactElement {
  if (url === undefined) {
    return <span>{children}</span>
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1 ${LINK_CLASSES}`}
    >
      {children}
      <ExternalLink size={14} aria-hidden="true" />
    </a>
  )
}

function detailsOf(run: ExecutionRunSummary, epicTitles: EpicTitles): readonly DetailListItem[] {
  return [
    {
      label: 'Ticket',
      value: <GitHubLink url={run.issueUrl}>#{run.issueNumber}</GitHubLink>,
    },
    ...(run.prNumber === undefined
      ? []
      : [
          {
            label: 'Pull request',
            value: <GitHubLink url={run.prUrl}>#{run.prNumber}</GitHubLink>,
          },
        ]),
    ...(run.epicSlug === undefined
      ? []
      : [
          {
            label: 'Epic',
            value: (
              <Link to={`/epics/${encodeURIComponent(run.epicSlug)}`} className={LINK_CLASSES}>
                {epicTitleOf(epicTitles, run.epicSlug)}
              </Link>
            ),
          },
        ]),
    { label: 'Time', value: formatDuration(run.totalDurationSeconds) },
    ...(run.settings === undefined ? [] : [{ label: 'Model', value: run.settings.model }]),
  ]
}

/** @riviere-role ui-page */
export function RunDetailsPage(): ReactElement {
  const { runId } = useParams<{ runId: string }>()
  const { run, settings, epicTitles, loading, errorMessage, retry } = useRunDetails(runId)

  if (run === undefined) {
    const isMissing = errorMessage === undefined && !loading
    return (
      <Page title={isMissing ? 'Ticket not found' : 'Ticket'} back={<BackToBoard />}>
        {errorMessage === undefined ? null : (
          <RetryNotice title="The ticket did not load" message={errorMessage} onRetry={retry} />
        )}
        {errorMessage === undefined && loading ? <LoadingState label="Loading the ticket" /> : null}
        {isMissing ? (
          <EmptyState
            title="The factory has no record of this ticket"
            description="Go back to “In progress” to see every ticket."
          />
        ) : null}
      </Page>
    )
  }

  return (
    <Page
      back={<BackToBoard />}
      title={<InlineCode text={run.title ?? `Ticket #${String(run.issueNumber)}`} />}
      status={<StatusSignal {...runStatusSignal(run)} />}
      details={<DetailList items={detailsOf(run, epicTitles)} />}
    >
      <RunNextStep run={run} settings={settings} />
      <RunSteps run={run} />
      <RunTelemetryTabs run={run} />
    </Page>
  )
}
