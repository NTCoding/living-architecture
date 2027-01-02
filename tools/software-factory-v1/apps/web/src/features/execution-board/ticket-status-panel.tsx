import type {
  ExecutionRunSummary,
  RunActivity,
  RunSettings,
} from '@software-factory/execution-telemetry-published-language'
import { Fragment, useState, type ReactElement, type ReactNode } from 'react'
import { Button, ButtonLink, ErrorNotice, GlassPanel } from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { ReviewResults } from './review-results'
import { StartRunDialog, type RunToStart } from './start-run-dialog'
import { statusOfTicket } from './ticket-status'
import { TicketTimeline } from './ticket-timeline'
import { stopsOfRun } from './timeline-stops'

/** @riviere-role ui-component */
export interface TicketStatusPanelProps {
  readonly run: ExecutionRunSummary
  readonly settings: RunSettings | undefined
}

/** @riviere-role ui-component */
export interface FactsProps {
  readonly facts: readonly { readonly name: string; readonly value: ReactNode }[]
}

/** @riviere-role ui-component */
export function Facts({ facts }: Readonly<FactsProps>): ReactElement | null {
  return facts.length === 0 ? null : (
    <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px] text-[var(--cad-ink)]">
      {facts.map(({ name, value }) => (
        <Fragment key={name}>
          <dt className="text-[var(--cad-ink-2)]">{name}</dt>
          <dd className="min-w-0 break-words">{value}</dd>
        </Fragment>
      ))}
    </dl>
  )
}

function Code({ children }: Readonly<{ readonly children: string }>): ReactElement {
  return <code className="font-mono text-[12px]">{children}</code>
}

function RightNow({ activity }: Readonly<{ readonly activity: RunActivity }>): ReactElement {
  const { doing, subject } = activity
  return subject === undefined ? (
    <>{doing}</>
  ) : (
    <>
      {doing}: <Code>{subject}</Code>
    </>
  )
}

function factsOf(run: ExecutionRunSummary): FactsProps['facts'] {
  const { rightNow, reason, yourPart } = statusOfTicket(run)
  const folder = run.issueClosed === true ? undefined : run.worktree
  return [
    ...(rightNow === undefined
      ? []
      : [{ name: 'Right now', value: <RightNow activity={rightNow} /> }]),
    ...(reason === undefined ? [] : [{ name: 'Reason', value: reason }]),
    ...(folder === undefined
      ? []
      : [
          {
            name: 'Where',
            value: (
              <>
                On this computer, in <Code>{folder}</Code>
              </>
            ),
          },
        ]),
    ...(yourPart === undefined ? [] : [{ name: 'Your part', value: yourPart }]),
  ]
}

function ticketOf(run: ExecutionRunSummary): RunToStart {
  return {
    work: 'build-issue',
    number: run.issueNumber,
    title: run.title ?? run.runId,
    epicSlug: run.epicSlug,
  }
}

/** What the person can start now. An open conversation comes first, because the run can go on. */
function workToStart(
  run: ExecutionRunSummary,
): readonly { readonly label: string; readonly run: RunToStart }[] {
  const working = run.status === 'running' || run.status === 'queued'
  if (run.issueClosed === true || working || run.waitsFor !== undefined) {
    return []
  }
  const { prNumber } = run
  return [
    ...(prNumber === undefined
      ? []
      : [
          {
            label: 'Let the agents fix my review comments',
            run: {
              work: 'address-feedback' as const,
              number: prNumber,
              title: run.title ?? run.runId,
            },
          },
        ]),
    ...(run.status === 'completed'
      ? []
      : [
          {
            label: 'Restart implementation',
            run: { ...ticketOf(run), failedTry: { folder: run.worktree, pullRequest: prNumber } },
          },
        ]),
  ]
}

function NextActions({
  run,
  onStart,
}: Readonly<{
  readonly run: ExecutionRunSummary
  readonly onStart: (toStart: RunToStart) => void
}>): ReactElement | null {
  const works = workToStart(run)
  return works.length === 0 ? null : (
    <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--cad-line-soft)] pt-3">
      {run.prUrl === undefined ? null : (
        <ButtonLink href={run.prUrl} variant="primary">
          View pull request on GitHub ↗
        </ButtonLink>
      )}
      {works.map(({ label, run: toStart }) => (
        <Button
          key={label}
          variant={works.length === 1 ? 'primary' : 'secondary'}
          onClick={() => {
            onStart(toStart)
          }}
        >
          {label}
        </Button>
      ))}
    </div>
  )
}

/**
 * Shows what happens with a ticket at this moment and what the person can do about it.
 * @riviere-role ui-component
 */
export function TicketStatusPanel({
  run,
  settings,
}: Readonly<TicketStatusPanelProps>): ReactElement {
  const { notifyMutation } = useFactoryRuntime()
  const [toStart, setToStart] = useState<RunToStart | undefined>(undefined)
  const [notice, setNotice] = useState<string | undefined>(undefined)

  return (
    <>
      {notice === undefined ? null : (
        <ErrorNotice severity="warning" title="The agents have started" message={notice} />
      )}
      <GlassPanel elevated>
        <section aria-label="Status of the ticket">
          <div className="mb-4">
            <h2 className="font-head text-[16px] font-bold text-[var(--cad-ink)]">
              {statusOfTicket(run).heading}
            </h2>
            {run.status === 'completed' && run.issueClosed !== true ? (
              <ReviewResults run={run} />
            ) : (
              <Facts facts={factsOf(run)} />
            )}
          </div>
          <TicketTimeline stops={stopsOfRun(run)} />
          <NextActions run={run} onStart={setToStart} />
        </section>
      </GlassPanel>
      {toStart === undefined ? null : (
        <StartRunDialog
          run={toStart}
          settings={run.settings ?? settings}
          onClose={() => {
            setToStart(undefined)
          }}
          onStarted={(startNotice) => {
            setToStart(undefined)
            setNotice(startNotice)
            notifyMutation()
          }}
        />
      )}
    </>
  )
}
