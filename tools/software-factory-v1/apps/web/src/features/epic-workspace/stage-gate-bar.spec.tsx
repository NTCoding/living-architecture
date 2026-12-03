import type {
  PlanningDocumentType,
  PlanningStagePhase,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { StageGateBar } from './stage-gate-bar'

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
      overrides.producesNoDocument === true ? undefined : (overrides.documentType ?? 'architecture'),
    phase: overrides.noPhase === true ? undefined : (overrides.phase ?? DRAFTING),
  }
}

interface RenderGateBarOptions {
  readonly stageCount?: number
  readonly openCommentCount?: number
  readonly busy?: boolean
  readonly agentHasRead?: boolean
  readonly errorMessage?: string | undefined
  readonly onApprove?: () => void
  readonly onNotifyAgent?: () => void
}

function renderGateBar(
  row: PlanningStageRailRow,
  {
    stageCount = 8,
    openCommentCount = 0,
    busy = false,
    agentHasRead = true,
    errorMessage = undefined,
    onApprove = () => {},
    onNotifyAgent = () => {},
  }: RenderGateBarOptions = {},
): void {
  render(
    <StageGateBar
      row={row}
      stageCount={stageCount}
      openCommentCount={openCommentCount}
      busy={busy}
      agentHasRead={agentHasRead}
      errorMessage={errorMessage}
      onApprove={onApprove}
      onNotifyAgent={onNotifyAgent}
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

describe('stage gate bar', () => {
  it('is one row: the stage signal, the filename and the sync control', () => {
    renderGateBar(railRow({ phase: DRAFTING }))

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE · DRAFTING')).toBeInTheDocument()
    expect(screen.getByText('architecture.md')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'The agent has read this page' })).toBeDisabled()
  })

  it('reads one step with the phase it is in, and counts only the stages the rail holds', () => {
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

  it('draws the stage signal in the one mockup colour on every stage and every phase', () => {
    for (const phase of [...ALL_PHASES, undefined]) {
      const view = render(
        <StageGateBar
          row={railRow({ phase, state: phase === DRAFTING ? 'current' : 'locked' })}
          stageCount={8}
          openCommentCount={0}
          busy={false}
          agentHasRead
          errorMessage={undefined}
          onApprove={() => {}}
          onNotifyAgent={() => {}}
        />,
      )

      expect(screen.getByText(/^STAGE 4 OF 8 · ARCHITECTURE/)).toHaveClass(
        'text-[var(--cad-amber-ink)]',
      )
      view.unmount()
    }
  })

  it('leaves the filename, the sync control and the phase word out on a stage that produces no document', () => {
    renderGateBar(railRow({ phase: DRAFTING, producesNoDocument: true }))

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE')).toBeInTheDocument()
    expect(screen.queryByText(/\.md$/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /agent/i })).not.toBeInTheDocument()
  })

  it('sits the sync control after the filename and before the approval control', () => {
    renderGateBar(railRow({ phase: DRAFTING }))

    expect(
      screen
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label') ?? button.textContent),
    ).toStrictEqual(['The agent has read this page', 'APPROVE'])
  })

  it('offers the sync control while the reader has an edit the agent has not read', async () => {
    const user = userEvent.setup()
    const notified = vi.fn()

    renderGateBar(railRow({ phase: DRAFTING }), {
      agentHasRead: false,
      onNotifyAgent: notified,
    })

    const notify = screen.getByRole('button', { name: 'Notify the agent' })

    expect(notify).toBeEnabled()
    await user.click(notify)
    expect(notified).toHaveBeenCalledTimes(1)
  })

  it('claims the agent is working while it writes the first draft', () => {
    renderGateBar(railRow({ phase: PREPARING_FIRST_DRAFT }))

    expect(screen.getByText('THE AGENT IS WORKING')).toBeInTheDocument()
  })

  it('claims the agent is working while it writes the draft from your answers', () => {
    renderGateBar(railRow({ phase: PREPARING_ANSWERS }))

    expect(screen.getByText('THE AGENT IS WORKING')).toBeInTheDocument()
  })

  it('names the phase the rail names, whatever the stage is doing', () => {
    render(
      <StageGateBar
        row={railRow({ phase: PREPARING_ANSWERS })}
        stageCount={8}
        openCommentCount={0}
        busy={false}
        agentHasRead
        errorMessage={undefined}
        onApprove={() => {}}
        onNotifyAgent={() => {}}
      />,
    )

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE · PREPARING')).toBeInTheDocument()
    expect(screen.queryByText(/DRAFTING/u)).not.toBeInTheDocument()
  })

  it('claims no work while the questionnaire waits on you', () => {
    renderGateBar(railRow({ phase: PREPARING_QUESTIONNAIRE }))

    expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
  })

  it('claims no work once the draft is yours to edit', () => {
    renderGateBar(railRow({ phase: DRAFTING }))

    expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
  })

  it('claims no work on a stage that is locked', () => {
    renderGateBar(railRow({ noPhase: true, state: 'locked' }))

    expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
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
          agentHasRead={true}
          errorMessage={undefined}
          onApprove={() => {}}
          onNotifyAgent={() => {}}
        />,
      )

      expect(screen.queryByRole('button', { name: 'APPROVE' })).not.toBeInTheDocument()
      view.unmount()
    }
  })

  it('blocks the approval on an open comment and says so in the title', async () => {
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

  it('blocks the approval while another transition runs and says so in the title', () => {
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
})
