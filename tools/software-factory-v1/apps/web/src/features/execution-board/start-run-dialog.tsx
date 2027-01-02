import {
  THINKING_LEVELS,
  type RunApprovals,
  type RunRequest,
  type RunSettings,
  type RunWork,
} from '@software-factory/execution-telemetry-published-language'
import { useState, type ReactElement, type SyntheticEvent } from 'react'
import { Button, ErrorNotice, Modal, SegmentedControl } from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { Toggle } from './collapsed-section'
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
  /** What the agents left behind when they failed. Undefined when they start for the first time. */
  readonly failedTry?:
    | { readonly folder: string | undefined; readonly pullRequest: number | undefined }
    | undefined
  /** Why the person may want to wait with this run. */
  readonly warning?: { readonly title: string; readonly message: string } | undefined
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
  readonly heading: string
  readonly start: string
  /** What the agents will do, for work that its button doesn't fully explain. */
  readonly explanation: readonly string[]
  /** The moments at which the work can stop for an approval. */
  readonly approvals: readonly { readonly of: Approval; readonly moment: string }[]
}

const BEFORE_FIXES = { of: 'fixes', moment: 'After each AI review, before the fixes' } as const

const BUILD_APPROVALS = [
  { of: 'plan', moment: 'When the plan is written, before any code' },
  BEFORE_FIXES,
] as const

function afterFailure({ folder, pullRequest }: NonNullable<RunToStart['failedTry']>): string[] {
  return [
    'The agents start from the beginning, on a new branch.',
    ...(folder === undefined
      ? []
      : [`The work of the failed attempt stays on this computer, in ${folder}.`]),
    ...(pullRequest === undefined
      ? []
      : [`Pull request #${String(pullRequest)} stays open until you close it.`]),
  ]
}

function wordsOf({ work, number, failedTry }: RunToStart): WorkWords {
  if (work === 'address-feedback') {
    return {
      heading: `Fix the review comments on pull request #${String(number)}`,
      start: 'Fix the comments',
      explanation: [
        'An agent reads every open comment on the pull request, changes the code and replies to each comment on GitHub.',
      ],
      approvals: [{ of: 'fixes', moment: 'Before the agent changes the code' }],
    }
  }
  return failedTry === undefined
    ? {
        heading: `Implement issue #${String(number)}`,
        start: 'Implement',
        explanation: [],
        approvals: BUILD_APPROVALS,
      }
    : {
        heading: `Restart the implementation of issue #${String(number)}`,
        start: 'Restart implementation',
        explanation: afterFailure(failedTry),
        approvals: BUILD_APPROVALS,
      }
}

const LABEL_CLASSES = 'mb-1 block text-[13px] font-semibold text-[var(--cad-ink)]'

function ReasonsToWait({ run }: Readonly<{ readonly run: RunToStart }>): ReactElement {
  return (
    <>
      {run.warning === undefined ? null : <ErrorNotice severity="warning" {...run.warning} />}
      {run.epicSlug === undefined ? null : <PlanNotOnMainNotice epicSlug={run.epicSlug} />}
    </>
  )
}

function ModelSettings({
  settings,
  onChange,
}: Readonly<{
  readonly settings: RunSettings
  readonly onChange: (settings: RunSettings) => void
}>): ReactElement {
  const loaded = useUsableModels()
  const favourites = useFavouriteModels()
  return (
    <div className="space-y-3">
      <ModelField
        id="run-model"
        label="Model"
        value={settings.model}
        loaded={loaded}
        favourites={favourites}
        onChange={(model) => {
          onChange({ ...settings, model })
        }}
      />
      <ModelField
        id="run-observer-model"
        label="Model for the agents' memory"
        value={settings.observerModel}
        loaded={loaded}
        favourites={favourites}
        onChange={(observerModel) => {
          onChange({ ...settings, observerModel })
        }}
      />
      <div>
        <span className={LABEL_CLASSES}>Thinking</span>
        <SegmentedControl
          ariaLabel="Thinking"
          options={THINKING_LEVELS.map((level) => ({ value: level, label: level.toUpperCase() }))}
          value={settings.thinking}
          onValueChange={(thinking) => {
            onChange({ ...settings, thinking })
          }}
        />
      </div>
    </div>
  )
}

/** The model matters less than what the agent does with the comments, so it starts out of sight. */
function MinorModelSettings({
  settings,
  onChange,
}: Readonly<Parameters<typeof ModelSettings>[0]>): ReactElement {
  const [open, setOpen] = useState(settings.model === '')
  return (
    <div className="border-t border-[var(--cad-line-soft)] pt-3">
      <Toggle
        open={open}
        onToggle={() => {
          setOpen(!open)
        }}
      >
        <span className="text-[13px] font-semibold text-[var(--cad-ink)]">Model settings</span>
      </Toggle>
      {open ? (
        <div className="mt-3">
          <ModelSettings settings={settings} onChange={onChange} />
        </div>
      ) : null}
    </div>
  )
}

const NO_SETTINGS: RunSettings = { model: '', observerModel: '', thinking: 'medium' }

/** @riviere-role ui-component */
export function StartRunDialog({
  run,
  settings: lastSettings,
  onClose,
  onStarted,
}: Readonly<StartRunDialogProps>): ReactElement {
  const { client } = useFactoryRuntime()
  const [settings, setSettings] = useState(lastSettings ?? NO_SETTINGS)
  const [approvals, setApprovals] = useState<RunApprovals>({ plan: true, fixes: true })
  const [starting, setStarting] = useState(false)
  const [refusal, setRefusal] = useState<string | undefined>(undefined)
  const words = wordsOf(run)
  const modelsAreMinor = run.work === 'address-feedback'

  async function start(request: RunRequest): Promise<void> {
    setStarting(true)
    setRefusal(undefined)
    try {
      const { notice } = await client.startRun(request)
      onStarted(notice)
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : 'Unknown error.')
      setStarting(false)
    }
  }

  function handleSubmit(event: SyntheticEvent): void {
    event.preventDefault()
    void start({
      work: run.work,
      number: run.number,
      settings,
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
      title={words.heading}
      description={run.title}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <ReasonsToWait run={run} />
        {words.explanation.length === 0 ? null : (
          <div className="space-y-1 text-[13px] leading-5 text-[var(--cad-ink)]">
            {words.explanation.map((sentence) => (
              <p key={sentence}>{sentence}</p>
            ))}
          </div>
        )}
        {modelsAreMinor ? null : <ModelSettings settings={settings} onChange={setSettings} />}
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
        {modelsAreMinor ? <MinorModelSettings settings={settings} onChange={setSettings} /> : null}
        {refusal === undefined ? null : (
          <ErrorNotice title="Couldn’t start the agents" message={refusal} />
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            type="submit"
            variant="primary"
            disabled={starting || settings.model === '' || settings.observerModel === ''}
          >
            {starting ? 'Starting…' : words.start}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
