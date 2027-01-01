import type {
  ExecutionRunSummary,
  RunSettings,
} from '@software-factory/execution-telemetry-published-language'
import { useState, type ReactElement } from 'react'
import { Button, ErrorNotice, GlassPanel } from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { RunReplyPanel } from './run-reply-panel'
import { StartRunDialog, type RunToStart } from './start-run-dialog'

/** @riviere-role ui-component */
export interface RunNextStepProps {
  readonly run: ExecutionRunSummary
  readonly settings: RunSettings | undefined
}

const NO_REASON = 'The factory recorded no reason.'

function ticketOf(run: ExecutionRunSummary): RunToStart {
  return {
    work: 'build-issue',
    number: run.issueNumber,
    title: run.title ?? run.runId,
    url: run.issueUrl,
  }
}

function PullRequestActions({
  run,
  prNumber,
  onStart,
}: Readonly<{
  readonly run: ExecutionRunSummary
  readonly prNumber: number
  readonly onStart: (toStart: RunToStart) => void
}>): ReactElement {
  const subject = { number: prNumber, title: run.title ?? run.runId, url: run.prUrl }
  return (
    <GlassPanel elevated>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-[var(--cad-ink)]">
          {run.status === 'completed'
            ? `Pull request #${String(prNumber)} is ready for you to review.`
            : `Pull request #${String(prNumber)} is open.`}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              onStart({ work: 'address-feedback', ...subject })
            }}
          >
            Address the comments
          </Button>
          <Button
            onClick={() => {
              onStart({ work: 'review-pull-request', ...subject })
            }}
          >
            Review it again
          </Button>
          <Button
            title="A new run starts from the main branch and opens another pull request."
            onClick={() => {
              onStart(ticketOf(run))
            }}
          >
            Build the ticket again
          </Button>
        </div>
      </div>
    </GlassPanel>
  )
}

function StoppedRunNotice({
  run,
  onStart,
}: Readonly<{
  readonly run: ExecutionRunSummary
  readonly onStart: (toStart: RunToStart) => void
}>): ReactElement {
  const failed = run.status === 'failed'
  return (
    <ErrorNotice
      severity={failed ? 'error' : 'warning'}
      title={failed ? 'This run failed' : 'This run can’t continue'}
      message={
        failed
          ? (run.failureReason ?? NO_REASON)
          : 'An older version of the factory started it. Start the ticket again.'
      }
      action={
        run.prNumber === undefined ? (
          <Button
            size="sm"
            onClick={() => {
              onStart(ticketOf(run))
            }}
          >
            Start again
          </Button>
        ) : undefined
      }
    />
  )
}

/**
 * Shows what the person can do with a run at this moment.
 * @riviere-role ui-component
 */
export function RunNextStep({ run, settings }: Readonly<RunNextStepProps>): ReactElement | null {
  const { notifyMutation } = useFactoryRuntime()
  const [toStart, setToStart] = useState<RunToStart | undefined>(undefined)
  const [notice, setNotice] = useState<string | undefined>(undefined)

  if (run.issueClosed === true) {
    return null
  }
  if (run.status === 'suspended' && run.waitsFor !== undefined) {
    return <RunReplyPanel run={run} wait={run.waitsFor} />
  }
  const stopped = run.status === 'failed' || run.status === 'suspended'
  const working = run.status === 'running' || run.status === 'queued'
  return (
    <>
      {notice === undefined ? null : (
        <ErrorNotice severity="warning" title="The run started" message={notice} />
      )}
      {stopped ? <StoppedRunNotice run={run} onStart={setToStart} /> : null}
      {run.prNumber === undefined || working ? null : (
        <PullRequestActions run={run} prNumber={run.prNumber} onStart={setToStart} />
      )}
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
