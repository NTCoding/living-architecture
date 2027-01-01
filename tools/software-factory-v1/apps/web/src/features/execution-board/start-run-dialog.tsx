import {
  THINKING_LEVELS,
  type RunRequest,
  type RunSettings,
  type RunWork,
  type ThinkingLevel,
} from '@software-factory/execution-telemetry-published-language'
import { useState, type ReactElement, type SyntheticEvent } from 'react'
import { Button, ErrorNotice, Modal, SegmentedControl } from '../../design-system/primitives'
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
  /** Undefined when the work has nothing to approve. */
  readonly approvals: string | undefined
}

const WORDS_BY_WORK: Readonly<Record<RunWork, WorkWords>> = {
  'build-issue': {
    heading: (number) => `Build issue #${String(number)}`,
    description: 'The factory plans the ticket, builds it and opens a pull request.',
    approvals: 'Wait for me to approve the plan and the responses to reviews',
  },
  'review-pull-request': {
    heading: (number) => `Review pull request #${String(number)}`,
    description: 'The reviewers read the pull request and post what they find on GitHub.',
    approvals: undefined,
  },
  'address-feedback': {
    heading: (number) => `Address the comments on pull request #${String(number)}`,
    description: 'The factory responds to every open comment and makes the changes.',
    approvals: 'Wait for me to approve the responses',
  },
}

const LABEL_CLASSES =
  'mb-1 block font-mono text-[10.5px] font-semibold text-[var(--cad-ink-2)] uppercase'

function ModelField({
  id,
  label,
  value,
  onChange,
}: Readonly<{
  readonly id: string
  readonly label: string
  readonly value: string
  readonly onChange: (value: string) => void
}>): ReactElement {
  return (
    <div>
      <label htmlFor={id} className={LABEL_CLASSES}>
        {label}
      </label>
      <input
        id={id}
        required
        value={value}
        spellCheck={false}
        pattern="[\w.\-]+/\S+"
        title="Write the provider, a slash and the model, such as opencode-go/deepseek."
        placeholder="provider/model"
        onChange={(event) => {
          onChange(event.target.value)
        }}
        className="w-full rounded-cad border border-[var(--cad-line)] bg-white px-3 py-2 font-mono text-[12px] text-[var(--cad-ink)]"
      />
    </div>
  )
}

function ReasonsToWait({ run }: Readonly<{ readonly run: RunToStart }>): ReactElement {
  return (
    <>
      {run.warning === undefined ? null : (
        <ErrorNotice severity="warning" title="This ticket is not ready" message={run.warning} />
      )}
      {run.epicSlug === undefined ? null : <PlanNotOnMainNotice epicSlug={run.epicSlug} />}
    </>
  )
}

/** @riviere-role ui-component */
export function StartRunDialog({
  run,
  settings,
  onClose,
  onStarted,
}: Readonly<StartRunDialogProps>): ReactElement {
  const { client } = useFactoryRuntime()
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
      title={words.heading(run.number)}
      description={words.description}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <p className="text-[13px] font-semibold text-[var(--cad-ink)]">
          {run.title}
          {run.url === undefined ? null : (
            <a
              href={run.url}
              target="_blank"
              rel="noreferrer"
              className="ml-2 font-mono text-[10.5px] text-[var(--cad-blue-ink)] no-underline hover:underline"
            >
              GitHub ↗
            </a>
          )}
        </p>
        <ReasonsToWait run={run} />
        <ModelField id="run-model" label="Model" value={model} onChange={setModel} />
        <ModelField
          id="run-observer-model"
          label="Model that keeps the agents' notes"
          value={observerModel}
          onChange={setObserverModel}
        />
        <div>
          <span className={LABEL_CLASSES}>Thinking</span>
          <SegmentedControl
            ariaLabel="Thinking"
            options={THINKING_LEVELS.map((level) => ({ value: level, label: level.toUpperCase() }))}
            value={thinking}
            onValueChange={setThinking}
          />
        </div>
        {words.approvals === undefined ? null : (
          <label className="flex items-center gap-2 text-[13px] text-[var(--cad-ink)]">
            <input
              type="checkbox"
              checked={approvals}
              onChange={(event) => {
                setApprovals(event.target.checked)
              }}
            />
            {words.approvals}
          </label>
        )}
        {refusal === undefined ? null : (
          <ErrorNotice title="The run did not start" message={refusal} />
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={starting}>
            {starting ? 'Starting…' : 'Start'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
