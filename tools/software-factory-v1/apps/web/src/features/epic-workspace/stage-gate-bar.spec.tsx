import type {
  PlanningDocumentType,
  PlanningStagePhase,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { StageGateBar, type StageGateBarProps } from './stage-gate-bar'

interface RailRowOverrides {
  readonly stage?: PlanningStageRailRow['stage']
  readonly ordinal?: number
  readonly label?: string
  readonly phase?: PlanningStagePhase | undefined
  readonly noPhase?: boolean
  readonly state?: PlanningStageRailRow['state']
  readonly documentType?: PlanningDocumentType
  readonly producesNoDocument?: boolean
}

function railRow(overrides: RailRowOverrides): PlanningStageRailRow {
  return {
    stage: overrides.stage ?? 'architecture',
    ordinal: overrides.ordinal ?? 4,
    label: overrides.label ?? 'Architecture',
    agentWork: 'Designs the components and records the confirmations.',
    state: overrides.state ?? 'current',
    documentType:
      overrides.producesNoDocument === true
        ? undefined
        : (overrides.documentType ?? 'architecture'),
    phase: overrides.noPhase === true ? undefined : (overrides.phase ?? DRAFTING),
  }
}

interface RenderGateBarOptions {
  readonly stageCount?: number
  readonly openCommentCount?: number
  readonly busy?: boolean
  readonly saveState?: StageGateBarProps['saveState']
  readonly errorMessage?: string | undefined
  readonly shipped?: boolean
  readonly onApprove?: () => void
  readonly onReturn?: () => void
}

function renderGateBar(
  row: PlanningStageRailRow,
  {
    stageCount = 8,
    openCommentCount = 0,
    busy = false,
    saveState = 'saved',
    errorMessage = undefined,
    shipped = false,
    onApprove = vi.fn(),
    onReturn = vi.fn(),
  }: RenderGateBarOptions = {},
): void {
  render(
    <StageGateBar
      row={row}
      stageCount={stageCount}
      openCommentCount={openCommentCount}
      busy={busy}
      saveState={saveState}
      errorMessage={errorMessage}
      shipped={shipped}
      onApprove={onApprove}
      onReturn={onReturn}
    />,
  )
}

const PREPARING_QUESTIONNAIRE: PlanningStagePhase = {
  status: 'preparing',
  preparation: 'questionnaire',
  waitingOn: 'you',
}

const PREPARING_ANSWERS: PlanningStagePhase = {
  status: 'preparing',
  preparation: 'questionnaire',
  waitingOn: 'agent',
}

const PREPARING_FIRST_DRAFT: PlanningStagePhase = {
  status: 'preparing',
  preparation: 'first-draft',
  waitingOn: 'agent',
}

const DRAFTING: PlanningStagePhase = { status: 'drafting' }

const PREPARING_ROWS = [
  { moment: 'waits for your answers', row: railRow({ phase: PREPARING_QUESTIONNAIRE }) },
  {
    moment: 'waits for the agent to read your answers',
    row: railRow({ phase: PREPARING_ANSWERS }),
  },
  { moment: 'waits for the first draft', row: railRow({ phase: PREPARING_FIRST_DRAFT }) },
] as const

const ROWS_OF_EVERY_PHASE = [
  {
    moment: 'waits for your answers',
    row: railRow({ phase: PREPARING_QUESTIONNAIRE, state: 'locked' }),
  },
  {
    moment: 'waits for the agent to read your answers',
    row: railRow({ phase: PREPARING_ANSWERS, state: 'locked' }),
  },
  {
    moment: 'waits for the first draft',
    row: railRow({ phase: PREPARING_FIRST_DRAFT, state: 'locked' }),
  },
  { moment: 'is drafting', row: railRow({ phase: DRAFTING }) },
  { moment: 'has no phase', row: railRow({ noPhase: true, state: 'locked' }) },
] as const

describe('StageGateBar', () => {
  it('reads the number, the name, the phase of the stage', () => {
    renderGateBar(railRow({ phase: DRAFTING }))

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE · DRAFTING')).toBeInTheDocument()
  })

  it('names the file of the document the stage writes', () => {
    renderGateBar(railRow({ phase: DRAFTING }))

    expect(screen.getByText('architecture.md')).toBeInTheDocument()
  })

  it('offers APPROVE during the drafting phase', () => {
    renderGateBar(railRow({ phase: DRAFTING }))

    expect(screen.getByRole('button', { name: 'APPROVE' })).toBeEnabled()
  })

  it('counts the stages it is given', () => {
    renderGateBar(railRow({ phase: PREPARING_QUESTIONNAIRE }), { stageCount: 3 })

    expect(screen.getByText('STAGE 4 OF 3 · ARCHITECTURE · PREPARING')).toBeInTheDocument()
  })

  it('names no phase on a stage that has none', () => {
    renderGateBar(railRow({ noPhase: true, producesNoDocument: true }))

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE')).toBeInTheDocument()
  })

  it('names no phase on a stage that writes no document', () => {
    renderGateBar(
      railRow({
        stage: 'task-creation',
        ordinal: 7,
        label: 'Task creation',
        phase: DRAFTING,
        producesNoDocument: true,
      }),
    )

    expect(screen.getByText('STAGE 7 OF 8 · TASK CREATION')).toBeInTheDocument()
    expect(screen.queryByText(/DRAFTING/u)).not.toBeInTheDocument()
  })

  it('names no file on a stage that writes no document', () => {
    renderGateBar(railRow({ phase: DRAFTING, producesNoDocument: true }))

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE')).toBeInTheDocument()
    expect(screen.queryByText(/\.md$/)).not.toBeInTheDocument()
  })

  it.each(ROWS_OF_EVERY_PHASE)('draws the stage in amber ink while it $moment', ({ row }) => {
    renderGateBar(row)

    expect(screen.getByText(/^STAGE 4 OF 8 · ARCHITECTURE/)).toHaveClass(
      'text-[var(--cad-amber-ink)]',
    )
  })

  it.each(ROWS_OF_EVERY_PHASE)(
    'does not claim the agent is working while the stage $moment',
    ({ row }) => {
      renderGateBar(row)

      expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
      expect(screen.queryByText(/working/iu)).not.toBeInTheDocument()
    },
  )

  it('reads PREPARING while the agent reads your answers', () => {
    renderGateBar(railRow({ phase: PREPARING_ANSWERS }))

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE · PREPARING')).toBeInTheDocument()
    expect(screen.queryByText(/DRAFTING/u)).not.toBeInTheDocument()
  })

  it('calls onApprove once when the reader presses APPROVE', async () => {
    const user = userEvent.setup()
    const approvals = vi.fn()
    renderGateBar(railRow({ phase: DRAFTING, documentType: 'delivery' }), { onApprove: approvals })

    await user.click(screen.getByRole('button', { name: 'APPROVE' }))

    expect(approvals).toHaveBeenCalledTimes(1)
  })

  it.each(PREPARING_ROWS)('offers no APPROVE button while the stage $moment', ({ row }) => {
    renderGateBar(row)

    expect(screen.queryByRole('button', { name: 'APPROVE' })).not.toBeInTheDocument()
  })

  it('disables APPROVE while a comment is open', () => {
    renderGateBar(railRow({ phase: DRAFTING, documentType: 'prd' }), { openCommentCount: 2 })

    expect(screen.getByRole('button', { name: 'APPROVE' })).toBeDisabled()
  })

  it('does not call onApprove while a comment is open', async () => {
    const user = userEvent.setup()
    const approvals = vi.fn()
    renderGateBar(railRow({ phase: DRAFTING, documentType: 'prd' }), {
      openCommentCount: 2,
      onApprove: approvals,
    })

    await user.click(screen.getByRole('button', { name: 'APPROVE' }))

    expect(approvals).not.toHaveBeenCalled()
  })

  it.each([
    {
      openCommentCount: 1,
      reason: '1 open comment must be resolved before this draft can be approved.',
    },
    {
      openCommentCount: 2,
      reason: '2 open comments must be resolved before this draft can be approved.',
    },
  ])('explains the disabled APPROVE button with “$reason”', ({ openCommentCount, reason }) => {
    renderGateBar(railRow({ phase: DRAFTING, documentType: 'prd' }), { openCommentCount })

    expect(screen.getByRole('button', { name: 'APPROVE' })).toHaveAttribute('title', reason)
  })

  it('disables APPROVE while a stage transition is running', () => {
    renderGateBar(railRow({ phase: DRAFTING, documentType: 'prd' }), { busy: true })

    const approve = screen.getByRole('button', { name: 'APPROVE' })
    expect(approve).toBeDisabled()
    expect(approve).toHaveAttribute('title', 'A stage transition is already running.')
  })

  it('shows why a stage transition failed', () => {
    renderGateBar(railRow({ phase: DRAFTING, documentType: 'prd' }), {
      errorMessage: 'The PRD approval checks failed.',
    })

    expect(screen.getByText('The PRD approval checks failed.')).toBeInTheDocument()
  })

  it('shows no failure while no stage transition has failed', () => {
    renderGateBar(railRow({ phase: DRAFTING, documentType: 'prd' }))

    expect(screen.getByRole('button', { name: 'APPROVE' })).toBeInTheDocument()
    expect(screen.queryByText(/failed/)).not.toBeInTheDocument()
  })

  it('calls onReturn once the reader confirms the return to a finished stage', async () => {
    const user = userEvent.setup()
    const onReturn = vi.fn()
    renderGateBar(railRow({ state: 'complete' }), { onReturn })

    await user.click(screen.getByRole('button', { name: 'Return to this stage' }))
    await user.click(screen.getByRole('button', { name: 'Return' }))

    expect(onReturn).toHaveBeenCalledTimes(1)
  })

  it.each([
    { moment: 'the current stage', row: railRow({ state: 'current' }), shipped: false },
    { moment: 'a locked stage', row: railRow({ state: 'locked' }), shipped: false },
    { moment: 'a shipped epic', row: railRow({ state: 'complete' }), shipped: true },
  ])('offers no return on $moment', ({ row, shipped }) => {
    renderGateBar(row, { shipped })

    expect(screen.queryByRole('button', { name: 'Return to this stage' })).not.toBeInTheDocument()
  })

  it.each([
    { saveState: 'dirty', reason: 'Your edits are still being saved.' },
    { saveState: 'saving', reason: 'Your edits are still being saved.' },
    {
      saveState: 'conflict',
      reason:
        'Your edits are not saved, because somebody else changed this document. Reload the latest version first.',
    },
  ] as const)(
    'explains why APPROVE is disabled while the edits are $saveState',
    ({ saveState, reason }) => {
      renderGateBar(railRow({}), { saveState })

      const approve = screen.getByRole('button', { name: 'APPROVE' })

      expect(approve).toBeDisabled()
      expect(approve).toHaveAttribute('title', reason)
    },
  )
})
