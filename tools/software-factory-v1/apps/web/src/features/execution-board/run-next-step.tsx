import {
  ExecutionRunReading,
  type ExecutionRunSummary,
  type RunSettings,
} from '@software-factory/execution-telemetry-published-language'
import { useState, type ReactElement } from 'react'
import { Button, ButtonLink, ErrorNotice, Panel } from '../../design-system/primitives'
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
    earlierPullRequest: run.prNumber,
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
    <Panel>
      <section aria-label="What you can do now" className="space-y-4">
        <h2 className="font-head text-heading font-bold text-[var(--cad-ink)]">
          {ExecutionRunReading.fromSummary(run).isReadyForReview()
            ? `Pull request #${String(prNumber)} is ready for your review`
            : `Pull request #${String(prNumber)} is open`}
        </h2>
        <div className="flex flex-wrap gap-3">
          {run.prUrl === undefined ? null : (
            <ButtonLink href={run.prUrl} variant="primary">
              Open the pull request
            </ButtonLink>
          )}
          <Button
            title="The agents respond to the open comments on GitHub and make the changes."
            onClick={() => {
              onStart({ work: 'address-feedback', ...subject })
            }}
          >
            Let the agents address the comments
          </Button>
          <Button
            title="The reviewers read the pull request again and comment on GitHub."
            onClick={() => {
              onStart({ work: 'review-pull-request', ...subject })
            }}
          >
            Run the AI review again
          </Button>
          <Button
            title="The agents start again from the main branch and open another pull request."
            onClick={() => {
              onStart(ticketOf(run))
            }}
          >
            Implement the ticket again
          </Button>
        </div>
      </section>
    </Panel>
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
      title={failed ? 'The agents failed' : 'The agents can’t continue'}
      message={
        failed
          ? (run.failureReason ?? NO_REASON)
          : 'An older version of the factory started this ticket. Start it again.'
      }
      action={
        run.prNumber === undefined ? (
          <Button
            variant="primary"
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

function isWorkedOn(run: ExecutionRunSummary): boolean {
  const isRunning = run.status === 'queued' || run.status === 'running'
  return isRunning && !ExecutionRunReading.fromSummary(run).isReadyForReview()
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
  return (
    <>
      {notice === undefined ? null : (
        <ErrorNotice severity="warning" title="The agents started" message={notice} />
      )}
      {stopped ? <StoppedRunNotice run={run} onStart={setToStart} /> : null}
      {run.prNumber === undefined || isWorkedOn(run) ? null : (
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
