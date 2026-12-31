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
  readonly onApprove?: () => void
}

function renderGateBar(
  row: PlanningStageRailRow,
  {
    stageCount = 8,
    openCommentCount = 0,
    busy = false,
    saveState = 'saved',
    errorMessage = undefined,
    onApprove = () => {},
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
      onApprove={onApprove}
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
const ALL_PHASES: readonly PlanningStagePhase[] = [
  PREPARING_QUESTIONNAIRE,
  PREPARING_ANSWERS,
  PREPARING_FIRST_DRAFT,
  DRAFTING,
]

describe('StageGateBar', () => {
  it('renders stage signal, document filename, APPROVE control in one row', () => {
    renderGateBar(railRow({ phase: DRAFTING }))

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE · DRAFTING')).toBeInTheDocument()
    expect(screen.getByText('architecture.md')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'APPROVE' })).toBeEnabled()
  })

  it('formats active phase using the provided stageCount denominator', () => {
    renderGateBar(railRow({ phase: PREPARING_QUESTIONNAIRE }), { stageCount: 3 })

    expect(screen.getByText('STAGE 4 OF 3 · ARCHITECTURE · PREPARING')).toBeInTheDocument()
  })

  it('says nothing about a phase on a stage that has none', () => {
    renderGateBar(railRow({ noPhase: true, producesNoDocument: true }))

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE')).toBeInTheDocument()
  })

  it('says nothing about a phase on a stage that writes no document, even with its gate open', () => {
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

  it('renders stage signal in uniform accent colour across every stage phase', () => {
    for (const phase of [...ALL_PHASES, undefined]) {
      const view = render(
        <StageGateBar
          row={railRow({ phase, state: phase === DRAFTING ? 'current' : 'locked' })}
          stageCount={8}
          openCommentCount={0}
          busy={false}
          saveState="saved"
          errorMessage={undefined}
          onApprove={() => {}}
        />,
      )

      expect(screen.getByText(/^STAGE 4 OF 8 · ARCHITECTURE/)).toHaveClass(
        'text-[var(--cad-amber-ink)]',
      )
      view.unmount()
    }
  })

  it('omits document filename alongside phase word on non-document stages', () => {
    renderGateBar(railRow({ phase: DRAFTING, producesNoDocument: true }))

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE')).toBeInTheDocument()
    expect(screen.queryByText(/\.md$/)).not.toBeInTheDocument()
  })

  it('never claims the agent is working, whatever the stage is doing', () => {
    for (const phase of [...ALL_PHASES, undefined]) {
      const view = render(
        <StageGateBar
          row={railRow({ phase, state: phase === DRAFTING ? 'current' : 'locked' })}
          stageCount={8}
          openCommentCount={0}
          busy={false}
          saveState="saved"
          errorMessage={undefined}
          onApprove={() => {}}
        />,
      )

      expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
      expect(screen.queryByText(/working/iu)).not.toBeInTheDocument()
      view.unmount()
    }
  })

  it('names the phase the rail names, whatever the stage is doing', () => {
    render(
      <StageGateBar
        row={railRow({ phase: PREPARING_ANSWERS })}
        stageCount={8}
        openCommentCount={0}
        busy={false}
        saveState="saved"
        errorMessage={undefined}
        onApprove={() => {}}
      />,
    )

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE · PREPARING')).toBeInTheDocument()
    expect(screen.queryByText(/DRAFTING/u)).not.toBeInTheDocument()
  })

  it('sends the approval when you press APPROVE during the drafting phase', async () => {
    const user = userEvent.setup()
    const approvals = vi.fn()

    renderGateBar(railRow({ phase: DRAFTING, documentType: 'delivery' }), {
      onApprove: approvals,
    })

    await user.click(screen.getByRole('button', { name: 'APPROVE' }))

    expect(approvals).toHaveBeenCalledTimes(1)
  })

  it('offers no approval while the stage is still preparing', () => {
    for (const phase of [PREPARING_QUESTIONNAIRE, PREPARING_ANSWERS, PREPARING_FIRST_DRAFT]) {
      const view = render(
        <StageGateBar
          row={railRow({ phase })}
          stageCount={8}
          openCommentCount={0}
          busy={false}
          saveState="saved"
          errorMessage={undefined}
          onApprove={() => {}}
        />,
      )

      expect(screen.queryByRole('button', { name: 'APPROVE' })).not.toBeInTheDocument()
      view.unmount()
    }
  })

  it('disables approval explaining unresolved thread count in title tooltip', async () => {
    const user = userEvent.setup()
    const approvals = vi.fn()

    renderGateBar(railRow({ phase: DRAFTING, documentType: 'prd' }), {
      openCommentCount: 2,
      onApprove: approvals,
    })

    const approve = screen.getByRole('button', { name: 'APPROVE' })

    expect(approve).toBeDisabled()
    expect(approve).toHaveAttribute(
      'title',
      '2 open comments must be resolved before this draft can be approved.',
    )

    await user.click(approve)

    expect(approvals).not.toHaveBeenCalled()
  })

  it('counts a single open comment in the singular in the block title', () => {
    renderGateBar(railRow({ phase: DRAFTING, documentType: 'prd' }), { openCommentCount: 1 })

    expect(screen.getByRole('button', { name: 'APPROVE' })).toHaveAttribute(
      'title',
      '1 open comment must be resolved before this draft can be approved.',
    )
  })

  it('disables approval explaining concurrent transition in title tooltip', () => {
    renderGateBar(railRow({ phase: DRAFTING, documentType: 'prd' }), { busy: true })

    const approve = screen.getByRole('button', { name: 'APPROVE' })

    expect(approve).toBeDisabled()
    expect(approve).toHaveAttribute('title', 'A stage transition is already running.')
  })

  it('shows a failed transition in the bar without a permanent complaint line', () => {
    renderGateBar(railRow({ phase: DRAFTING, documentType: 'prd' }), {
      errorMessage: 'The PRD approval checks failed.',
    })

    expect(screen.getByText('The PRD approval checks failed.')).toBeInTheDocument()
  })

  it('shows nothing extra while a transition has not failed', () => {
    renderGateBar(railRow({ phase: DRAFTING, documentType: 'prd' }))

    expect(screen.getByRole('button', { name: 'APPROVE' })).toBeInTheDocument()
    expect(screen.queryByText(/failed/)).not.toBeInTheDocument()
  })

  it.each([
    { saveState: 'dirty', reason: 'Your edits are still being saved.' },
    { saveState: 'saving', reason: 'Your edits are still being saved.' },
    {
      saveState: 'conflict',
      reason:
        'Your edits are not saved, because somebody else changed this document. Reload the latest version first.',
    },
  ] as const)('refuses approval while the edits are $saveState', ({ saveState, reason }) => {
    renderGateBar(railRow({}), { saveState })

    const approve = screen.getByRole('button', { name: 'APPROVE' })

    expect(approve).toBeDisabled()
    expect(approve).toHaveAttribute('title', reason)
  })
})
