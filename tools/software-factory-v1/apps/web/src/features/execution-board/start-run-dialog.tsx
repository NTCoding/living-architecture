import {
  THINKING_LEVELS,
  type RunRequest,
  type RunSettings,
  type RunWork,
  type ThinkingLevel,
} from '@software-factory/execution-telemetry-published-language'
import { ExternalLink } from 'lucide-react'
import { useState, type ReactElement, type SyntheticEvent } from 'react'
import {
  Button,
  ErrorNotice,
  FormField,
  InlineCode,
  Modal,
  ModalActions,
  SegmentedControl,
  TextInput,
} from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { PlanNotOnMainNotice } from './plan-not-on-main-notice'

/** @riviere-role ui-component */
export interface RunToStart {
  readonly work: RunWork
  readonly number: number
  readonly title: string
  readonly url?: string | undefined
  readonly epicSlug?: string | undefined
  /** Why the person may want to wait with this run. */
  readonly warning?: string | undefined
  /** The pull request that the agents opened when they implemented this ticket before. */
  readonly earlierPullRequest?: number | undefined
}

/** @riviere-role ui-component */
export interface StartRunDialogProps {
  readonly run: RunToStart
  readonly settings: RunSettings | undefined
  readonly onClose: () => void
  readonly onStarted: (notice: string | undefined) => void
}

interface WorkWords {
  readonly heading: (number: number) => string
  readonly description: string
  /** When the agents wait. Undefined when the work has nothing to approve. */
  readonly approvals: string | undefined
}

const WORDS_BY_WORK: Readonly<Record<RunWork, WorkWords>> = {
  'build-issue': {
    heading: (number) => `Implement ticket #${String(number)}`,
    description: 'The agents write a plan, the code and a pull request.',
    approvals: 'The agents stop after the plan, and again before they respond to a review.',
  },
  'review-pull-request': {
    heading: (number) => `Review pull request #${String(number)}`,
    description: 'The AI reviewers read the pull request and post what they find on GitHub.',
    approvals: undefined,
  },
  'address-feedback': {
    heading: (number) => `Address the comments on pull request #${String(number)}`,
    description: 'The agents respond to every open comment and make the changes.',
    approvals: 'The agents stop before they respond, and show you every response.',
  },
}

const THINKING_LABELS: Readonly<Record<ThinkingLevel, string>> = {
  off: 'Off',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
}

function ModelField({
  id,
  label,
  hint,
  value,
  onChange,
}: Readonly<{
  readonly id: string
  readonly label: string
  readonly hint: string
  readonly value: string
  readonly onChange: (value: string) => void
}>): ReactElement {
  return (
    <FormField id={id} label={label} hint={hint}>
      <TextInput
        id={id}
        aria-describedby={`${id}-hint`}
        required
        value={value}
        spellCheck={false}
        pattern="[\w.\-]+/\S+"
        title="Write the provider, a slash and the model, such as opencode-go/deepseek."
        onChange={(event) => {
          onChange(event.target.value)
        }}
      />
    </FormField>
  )
}

function ReasonsToWait({ run }: Readonly<{ readonly run: RunToStart }>): ReactElement {
  return (
    <>
      {run.earlierPullRequest === undefined ? null : (
        <ErrorNotice
          severity="warning"
          title={`Pull request #${String(run.earlierPullRequest)} stays open`}
          message="The agents start again from the main branch and open another pull request. Close the old one on GitHub if you don’t need it."
        />
      )}
      {run.warning === undefined ? null : (
        <ErrorNotice severity="warning" title="This ticket is not ready" message={run.warning} />
      )}
      {run.epicSlug === undefined ? null : <PlanNotOnMainNotice epicSlug={run.epicSlug} />}
    </>
  )
}

function ApprovalChoice({
  hint,
  checked,
  onChange,
}: Readonly<{
  readonly hint: string | undefined
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
}>): ReactElement | null {
  if (hint === undefined) {
    return null
  }
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-body text-[var(--cad-ink)]">
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0"
        aria-describedby="run-approvals-hint"
        checked={checked}
        onChange={(event) => {
          onChange(event.target.checked)
        }}
      />
      <span>
        <span className="block font-semibold">Wait for my approval</span>
        <span id="run-approvals-hint" className="block text-[var(--cad-ink-2)]">
          {hint}
        </span>
      </span>
    </label>
  )
}

function startLabelFor(run: RunToStart, refusal: string | undefined): string {
  if (refusal !== undefined) {
    return 'Try again'
  }
  return run.warning === undefined ? 'Start' : 'Start anyway'
}

function headingFor(run: RunToStart): string {
  const heading = WORDS_BY_WORK[run.work].heading(run.number)
  return run.earlierPullRequest === undefined ? heading : `${heading} again`
}

/** @riviere-role ui-component */
export function StartRunDialog({
  run,
  settings,
  onClose,
  onStarted,
}: Readonly<StartRunDialogProps>): ReactElement {
  const { client, notifyMutation } = useFactoryRuntime()
  const [model, setModel] = useState(settings?.model ?? '')
  const [observerModel, setObserverModel] = useState(settings?.observerModel ?? '')
  const [thinking, setThinking] = useState<ThinkingLevel>(settings?.thinking ?? 'medium')
  const [approvals, setApprovals] = useState(true)
  const [starting, setStarting] = useState(false)
  const [refusal, setRefusal] = useState<string | undefined>(undefined)
  const words = WORDS_BY_WORK[run.work]

  async function start(request: RunRequest): Promise<void> {
    setStarting(true)
    setRefusal(undefined)
    try {
      const { notice } = await client.startRun(request)
      onStarted(notice)
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : 'The factory gave no reason.')
      setStarting(false)
    }
  }

  function handleSubmit(event: SyntheticEvent): void {
    event.preventDefault()
    void start({
      work: run.work,
      number: run.number,
      settings: { model: model.trim(), observerModel: observerModel.trim(), thinking },
      approvals,
    })
  }

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
      title={headingFor(run)}
      description={words.description}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <p className="flex items-start justify-between gap-4 rounded-cad bg-[var(--cad-paper)] px-4 py-3 text-subheading font-semibold text-[var(--cad-ink)]">
          <span className="min-w-0">
            <InlineCode text={run.title} />
          </span>
          {run.url === undefined ? null : (
            <a
              href={run.url}
              target="_blank"
              rel="noreferrer"
              className="mt-px flex shrink-0 items-center gap-1 text-body font-medium text-[var(--cad-blue-ink)] hover:underline"
            >
              Open on GitHub
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          )}
        </p>
        <ReasonsToWait run={run} />
        <ApprovalChoice hint={words.approvals} checked={approvals} onChange={setApprovals} />
        <ModelField
          id="run-model"
          label="Model of the agents"
          hint="The provider, a slash and the model, such as opencode-go/deepseek."
          value={model}
          onChange={setModel}
        />
        <ModelField
          id="run-observer-model"
          label="Model for the notes"
          hint="It sums up long conversations for the agents. A small, cheap model is enough."
          value={observerModel}
          onChange={setObserverModel}
        />
        <div>
          <p className="mb-1.5 text-body font-semibold text-[var(--cad-ink)]">
            How much the agents think
          </p>
          <SegmentedControl
            ariaLabel="How much the agents think"
            options={THINKING_LEVELS.map((level) => ({
              value: level,
              label: THINKING_LABELS[level],
            }))}
            value={thinking}
            onValueChange={setThinking}
          />
        </div>
        <ModalActions
          problem={
            refusal === undefined ? undefined : (
              <ErrorNotice title="The agents did not start" message={refusal} />
            )
          }
        >
          <Button
            onClick={() => {
              onClose()
              if (refusal !== undefined) {
                notifyMutation()
              }
            }}
          >
            {refusal === undefined ? 'Cancel' : 'Close'}
          </Button>
          <Button type="submit" variant="primary" disabled={starting}>
            {starting ? 'Starting…' : startLabelFor(run, refusal)}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  )
}
