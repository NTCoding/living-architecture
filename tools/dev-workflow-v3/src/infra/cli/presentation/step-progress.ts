const STILL_RUNNING_EVERY_MS = 5 * 60 * 1000

const WIDTH_OF_A_STEP_NAME = 28

/** What the steps of a run looked like at one moment. */
type ProgressView = {
  readonly at: number
  readonly groups: readonly {
    /** The review cycle that the steps belong to, or null for the steps of the run itself. */
    readonly title: string | null
    readonly steps: readonly StepView[]
  }[]
}

type StepView = {
  readonly id: string
  readonly status: string
  readonly startedAt: number | null
  readonly endedAt: number | null
}

/**
 * Lists the steps that ended or stopped to wait since the last look and the steps that have run
 * for another five minutes.
 *
 * @riviere-role cli-output-formatter
 */
export function formatProgress(before: ProgressView, now: ProgressView): readonly string[] {
  return now.groups.flatMap(({ title, steps }) => {
    const known = before.groups.find((group) => group.title === title)?.steps ?? []
    const lines = steps.flatMap((step) => {
      const earlier = known.find((candidate) => candidate.id === step.id)
      return step.status === 'running'
        ? stillRunning(step, before.at, now.at)
        : changed(step, earlier, now.at)
    })
    if (title === null) return lines.map((line) => `  ${line}`)
    const heading = known.length === 0 && steps.length > 0 ? [`  ${title}`] : []
    return [...heading, ...lines.map((line) => `    ${line}`)]
  })
}

function changed(step: StepView, earlier: StepView | undefined, now: number): readonly string[] {
  const isKnown = earlier?.status === step.status && earlier.startedAt === step.startedAt
  if (isKnown) return []
  return [lineFor(markOf(step.status), step.id, elapsed(step, step.endedAt ?? now))]
}

function stillRunning(step: StepView, before: number, now: number): readonly string[] {
  const announced = Math.floor(elapsed(step, before) / STILL_RUNNING_EVERY_MS)
  const due = Math.floor(elapsed(step, now) / STILL_RUNNING_EVERY_MS)
  return due > announced ? [lineFor('·', step.id, elapsed(step, now))] : []
}

function elapsed(step: StepView, until: number): number {
  return Math.max(0, until - (step.startedAt ?? until))
}

function lineFor(mark: string, id: string, milliseconds: number): string {
  return `${mark} ${id.padEnd(WIDTH_OF_A_STEP_NAME)} ${duration(milliseconds)}`
}

function duration(milliseconds: number): string {
  const seconds = Math.round(milliseconds / 1000)
  if (seconds < 60) return `${String(seconds)}s`
  return `${String(Math.floor(seconds / 60))}m ${String(seconds % 60).padStart(2, '0')}s`
}

function markOf(status: string): string {
  if (status === 'success') return '✓'
  if (status === 'suspended') return '…'
  return '✗'
}
