import type {
  PlanningStagePhase,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { StageGateBar, type StageGateBarProps } from './stage-gate-bar'

const DRAFTING: PlanningStagePhase = { status: 'drafting' }
const WAITS_FOR_YOUR_ANSWERS: PlanningStagePhase = {
  status: 'preparing',
  preparation: 'questionnaire',
  waitingOn: 'you',
}
const AGENT_READS_ANSWERS: PlanningStagePhase = {
  status: 'preparing',
  preparation: 'questionnaire',
  waitingOn: 'agent',
}
const AGENT_WRITES_DRAFT: PlanningStagePhase = {
  status: 'preparing',
  preparation: 'first-draft',
  waitingOn: 'agent',
}

function railRow(overrides: Partial<PlanningStageRailRow> = {}): PlanningStageRailRow {
  return {
    stage: 'architecture',
    ordinal: 4,
    label: 'Architecture',
    agentWork: 'Designs the components and records the confirmations.',
    state: 'current',
    documentType: 'architecture',
    phase: DRAFTING,
    ...overrides,
  }
}

const TICKET_CREATION_ROW = railRow({
  stage: 'task-creation',
  ordinal: 7,
  label: 'Ticket creation',
  documentType: undefined,
})

function renderGateBar(
  row: PlanningStageRailRow,
  overrides: Partial<Omit<StageGateBarProps, 'row'>> = {},
): void {
  render(
    <StageGateBar
      row={row}
      openCommentCount={0}
      busy={false}
      saveState="saved"
      shipped={false}
      agentIsAbsent={false}
      hasResult={false}
      onShowComments={undefined}
      onApprove={vi.fn()}
      onReturn={vi.fn()}
      {...overrides}
    />,
  )
}

describe('StageGateBar', () => {
  it.each([
    {
      moment: 'the draft is ready',
      row: railRow(),
      status: 'Ready for your review',
      nextStep: 'Read the architecture, then approve it.',
    },
    {
      moment: 'the tickets are ready',
      row: TICKET_CREATION_ROW,
      status: 'Ready for your review',
      nextStep: 'Check the tickets, then approve them.',
    },
    {
      moment: 'the agent has questions',
      row: railRow({ phase: WAITS_FOR_YOUR_ANSWERS }),
      status: 'Questions for you',
      nextStep: 'Answer them, and the agent writes the draft.',
    },
    {
      moment: 'the agent reads your answers',
      row: railRow({ phase: AGENT_READS_ANSWERS }),
      status: 'Agent writes questions',
      nextStep: 'You don’t have to do anything now.',
    },
    {
      moment: 'the agent writes the draft',
      row: railRow({ phase: AGENT_WRITES_DRAFT }),
      status: 'Agent writes the draft',
      nextStep: 'You don’t have to do anything now.',
    },
    {
      moment: 'the document is approved',
      row: railRow({ state: 'complete', phase: undefined }),
      status: 'Approved',
      nextStep: 'You can still read and change it.',
    },
    {
      moment: 'the tickets are approved',
      row: { ...TICKET_CREATION_ROW, state: 'complete' as const, phase: undefined },
      status: 'Approved',
      nextStep: 'Every ticket is on GitHub.',
    },
    {
      moment: 'the stage is locked',
      row: railRow({ state: 'locked', phase: undefined }),
      status: 'Not started',
      nextStep: 'It starts when you approve the stages before it.',
    },
  ])('shows the status and the next step when $moment', ({ row, status, nextStep }) => {
    renderGateBar(row)

    expect(screen.getByText(status)).toBeInTheDocument()
    expect(screen.getByText(nextStep)).toBeInTheDocument()
  })

  it('asks for the earlier approvals on a locked stage that has a document already', () => {
    renderGateBar(railRow({ state: 'locked', phase: undefined }), { hasResult: true })

    expect(screen.getByText('Not approved yet')).toBeInTheDocument()
    expect(screen.getByText('Approve the stages before it first.')).toBeInTheDocument()
  })

  it('calls onApprove once when the person presses Approve', async () => {
    const user = userEvent.setup()
    const onApprove = vi.fn()
    renderGateBar(railRow({ documentType: 'delivery' }), { onApprove })

    await user.click(screen.getByRole('button', { name: 'Approve' }))

    expect(onApprove).toHaveBeenCalledTimes(1)
  })

  it.each([
    { moment: 'waits for your answers', phase: WAITS_FOR_YOUR_ANSWERS },
    { moment: 'waits for the agent to read your answers', phase: AGENT_READS_ANSWERS },
    { moment: 'waits for the first draft', phase: AGENT_WRITES_DRAFT },
  ])('offers no Approve button while the stage $moment', ({ phase }) => {
    renderGateBar(railRow({ phase }))

    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
  })

  it('does not call onApprove while a comment is open', async () => {
    const user = userEvent.setup()
    const onApprove = vi.fn()
    renderGateBar(railRow(), { openCommentCount: 2, onApprove })

    await user.click(screen.getByRole('button', { name: 'Approve' }))

    expect(onApprove).not.toHaveBeenCalled()
  })

  it.each([
    {
      openCommentCount: 1,
      reason: 'There is 1 open comment. Resolve it before you approve.',
    },
    {
      openCommentCount: 2,
      reason: 'There are 2 open comments. Resolve them before you approve.',
    },
  ])('explains the disabled Approve button with “$reason”', ({ openCommentCount, reason }) => {
    renderGateBar(railRow(), { openCommentCount })

    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
    expect(screen.getByText(reason)).toBeInTheDocument()
  })

  it.each([
    { saveState: 'dirty', reason: 'Your edits are still being saved.' },
    { saveState: 'saving', reason: 'Your edits are still being saved.' },
    {
      saveState: 'conflict',
      reason: 'This document changed while you were editing it. Load the latest version first.',
    },
  ] as const)(
    'explains why Approve is disabled while the edits are $saveState',
    ({ saveState, reason }) => {
      renderGateBar(railRow(), { saveState })

      expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
      expect(screen.getByText(reason)).toBeInTheDocument()
    },
  )

  it('disables Approve while another action of the stage runs', () => {
    renderGateBar(railRow(), { busy: true })

    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
  })

  it('opens the closed comments when the person presses Show the comments', async () => {
    const user = userEvent.setup()
    const onShowComments = vi.fn()
    renderGateBar(railRow(), { openCommentCount: 2, onShowComments })

    await user.click(screen.getByRole('button', { name: 'Show the comments' }))

    expect(onShowComments).toHaveBeenCalledTimes(1)
  })

  it.each([
    {
      moment: 'the comments are beside the document',
      openCommentCount: 2,
      onShowComments: undefined,
    },
    { moment: 'no comment is open', openCommentCount: 0, onShowComments: vi.fn() },
  ])('offers no Show the comments button when $moment', ({ openCommentCount, onShowComments }) => {
    renderGateBar(railRow(), { openCommentCount, onShowComments })

    expect(screen.queryByRole('button', { name: 'Show the comments' })).not.toBeInTheDocument()
  })

  it('calls onReturn once the person confirms that a complete stage opens again', async () => {
    const user = userEvent.setup()
    const onReturn = vi.fn()
    renderGateBar(railRow({ state: 'complete' }), { onReturn })

    await user.click(screen.getByRole('button', { name: 'Reopen this stage' }))
    expect(onReturn).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Reopen' }))

    expect(onReturn).toHaveBeenCalledTimes(1)
  })

  it.each([
    { moment: 'the current stage', row: railRow(), shipped: false },
    { moment: 'a locked stage', row: railRow({ state: 'locked' }), shipped: false },
    { moment: 'a shipped epic', row: railRow({ state: 'complete' }), shipped: true },
  ])('offers no Reopen this stage button on $moment', ({ row, shipped }) => {
    renderGateBar(row, { shipped })

    expect(screen.queryByRole('button', { name: 'Reopen this stage' })).not.toBeInTheDocument()
  })
})
