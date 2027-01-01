import {
  THINKING_LEVELS,
  type RunApprovals,
  type RunRequest,
  type RunSettings,
  type RunWork,
  type ThinkingLevel,
} from '@software-factory/execution-telemetry-published-language'
import { useState, type ReactElement, type SyntheticEvent } from 'react'
import { Button, ErrorNotice, Modal, SegmentedControl } from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { ModelField } from './model-field'
import { PlanNotOnMainNotice } from './plan-not-on-main-notice'
import { useUsableModels } from './usable-models'
import { useFavouriteModels } from '../../runtime/use-favourite-models'

/** @riviere-role ui-component */
export interface RunToStart {
  readonly work: RunWork
  readonly number: number
  readonly title: string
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

type Approval = keyof RunApprovals

interface WorkWords {
  readonly heading: (number: number) => string
  readonly start: string
  /** The moments at which the work can stop for an approval. */
  readonly approvals: readonly { readonly of: Approval; readonly moment: string }[]
}

const BEFORE_FIXES = { of: 'fixes', moment: 'After each AI review, before the fixes' } as const

const WORDS_BY_WORK: Readonly<Record<RunWork, WorkWords>> = {
  'build-issue': {
    heading: (number) => `Implement issue #${String(number)}`,
    start: 'Implement',
    approvals: [{ of: 'plan', moment: 'When the plan is written, before any code' }, BEFORE_FIXES],
  },
  'review-pull-request': {
    heading: (number) => `Review pull request #${String(number)}`,
    start: 'Run the AI review',
    approvals: [],
  },
  'address-feedback': {
    heading: (number) => `Address the comments on pull request #${String(number)}`,
    start: 'Address the comments',
    approvals: [{ of: 'fixes', moment: 'When the replies are written, before the fixes' }],
  },
}

const LABEL_CLASSES = 'mb-1 block text-[13px] font-semibold text-[var(--cad-ink)]'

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
  const [approvals, setApprovals] = useState<RunApprovals>({ plan: true, fixes: true })
  const [starting, setStarting] = useState(false)
  const [refusal, setRefusal] = useState<string | undefined>(undefined)
  const loadedModels = useUsableModels()
  const favourites = useFavouriteModels()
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
      settings: { model, observerModel, thinking },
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
      description={run.title}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <ReasonsToWait run={run} />
        <ModelField
          id="run-model"
          label="Model"
          value={model}
          loaded={loadedModels}
          favourites={favourites}
          onChange={setModel}
        />
        <ModelField
          id="run-observer-model"
          label="Model for the agents' memory"
          value={observerModel}
          loaded={loadedModels}
          favourites={favourites}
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
        {words.approvals.length === 0 ? null : (
          <fieldset className="border-0 p-0">
            <legend className={LABEL_CLASSES}>Stop and ask for your approval</legend>
            {words.approvals.map(({ of, moment }) => (
              <label
                key={of}
                className="flex items-center gap-2 py-0.5 text-[13px] text-[var(--cad-ink)]"
              >
                <input
                  type="checkbox"
                  checked={approvals[of]}
                  onChange={(event) => {
                    setApprovals({ ...approvals, [of]: event.target.checked })
                  }}
                />
                {moment}
              </label>
            ))}
          </fieldset>
        )}
        {refusal === undefined ? null : (
          <ErrorNotice title="The run did not start" message={refusal} />
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            type="submit"
            variant="primary"
            disabled={starting || model === '' || observerModel === ''}
          >
            {starting ? 'Starting…' : words.start}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
