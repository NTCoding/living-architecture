import type {
  PlanningStagePhase,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EpicStageRail } from './epic-stage-rail'

function railRow(
  stage: PlanningStageRailRow['stage'],
  ordinal: number,
  label: string,
  state: PlanningStageRailRow['state'],
  phase: PlanningStagePhase | undefined,
  documentType?: PlanningStageRailRow['documentType'],
): PlanningStageRailRow {
  return {
    stage,
    ordinal,
    label,
    agentWork: 'Work.',
    state,
    documentType,
    phase,
  }
}

const ROWS: readonly PlanningStageRailRow[] = [
  railRow(
    'problem-definition',
    1,
    'Problem definition',
    'complete',
    undefined,
    'problem-definition',
  ),
  railRow(
    'solution-exploration',
    2,
    'Solution exploration',
    'complete',
    undefined,
    'solution-exploration',
  ),
  railRow('prd', 3, 'PRD', 'current', { status: 'drafting' }, 'prd'),
  railRow('architecture', 4, 'Architecture', 'locked', undefined, 'architecture'),
  railRow('dogfooding', 5, 'Dogfooding', 'locked', undefined, 'dogfooding'),
  railRow('delivery-planning', 6, 'Delivery planning', 'locked', undefined, 'delivery'),
  railRow('task-creation', 7, 'Ticket creation', 'locked', undefined),
  railRow('planning-complete', 8, 'Planning complete', 'locked', undefined),
]

function renderRail(
  rows: readonly PlanningStageRailRow[] = ROWS,
  selectedStage: PlanningStageRailRow['stage'] | undefined = 'prd',
  agentIsAbsent = false,
): {
  readonly onSelectStage: ReturnType<typeof vi.fn>
  readonly onCollapse: ReturnType<typeof vi.fn>
} {
  const onSelectStage = vi.fn()
  const onCollapse = vi.fn()
  render(
    <EpicStageRail
      rows={rows}
      threads={[]}
      agentIsAbsent={agentIsAbsent}
      selectedStage={selectedStage}
      onSelectStage={onSelectStage}
      onCollapse={onCollapse}
    />,
  )
  return { onSelectStage, onCollapse }
}

describe('EpicStageRail', () => {
  it('lists the eight planning stages', () => {
    renderRail()

    expect(screen.getByRole('heading', { name: 'Stages' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(8)
  })

  it('lists no approval stage', () => {
    renderRail()

    expect(screen.queryByText(/approval/i)).not.toBeInTheDocument()
  })

  it('shows whose turn it is on the current stage', () => {
    renderRail()

    expect(
      within(screen.getByRole('button', { name: /PRD/ })).getByText('Ready for your review'),
    ).toBeInTheDocument()
  })

  it('marks the stage that is open', () => {
    renderRail()

    expect(screen.getByRole('button', { name: /PRD/ })).toHaveAttribute('aria-current', 'page')
  })

  it('shows Questions for you on the current stage while it waits for the answers', () => {
    const preparingRow = railRow(
      'problem-definition',
      1,
      'Problem definition',
      'current',
      { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' },
      'problem-definition',
    )

    renderRail([preparingRow, ...ROWS.slice(1)], 'problem-definition')

    expect(
      within(screen.getByRole('button', { name: /Problem definition/ })).getByText(
        'Questions for you',
      ),
    ).toBeInTheDocument()
  })

  it('shows the number of a stage until it is approved', () => {
    renderRail()

    expect(screen.getByRole('button', { name: /PRD/ })).toHaveTextContent('3')
    expect(screen.getByRole('button', { name: /Architecture/ })).toHaveTextContent('4')
    expect(screen.getByRole('button', { name: /Problem definition/ })).not.toHaveTextContent('1')
  })

  it('shows no number and no status on the last stage', () => {
    const lastRow = railRow('planning-complete', 8, 'Planning complete', 'current', undefined)
    renderRail([...ROWS.slice(0, 7), lastRow], 'planning-complete')

    expect(screen.getByRole('button', { name: 'Planning complete' })).toHaveTextContent(
      /^Planning complete$/,
    )
  })

  it('shows Waiting for an agent on a stage that an absent agent has to work on', () => {
    const waitingRow = railRow('architecture', 4, 'Architecture', 'current', {
      status: 'preparing',
      preparation: 'first-draft',
      waitingOn: 'agent',
    })
    renderRail([waitingRow], 'architecture', true)

    expect(screen.getByText('Waiting for an agent')).toBeInTheDocument()
  })

  it('counts the open comments of a stage beside it', () => {
    render(
      <EpicStageRail
        rows={ROWS}
        threads={[
          {
            id: 'T-01',
            epicSlug: 'epic-a',
            docType: 'prd',
            anchor: { quote: 'scope', prefix: '', suffix: '', headingPath: '## Scope' },
            anchorState: 'attached',
            status: 'open',
            messages: [],
            createdAt: '2026-11-29T09:00:00.000Z',
            updatedAt: '2026-11-29T09:00:00.000Z',
          },
          {
            id: 'T-02',
            epicSlug: 'epic-a',
            docType: 'prd',
            anchor: { quote: 'scope', prefix: '', suffix: '', headingPath: '## Scope' },
            anchorState: 'attached',
            status: 'resolved',
            messages: [],
            createdAt: '2026-11-29T09:00:00.000Z',
            updatedAt: '2026-11-29T09:00:00.000Z',
          },
        ]}
        agentIsAbsent={false}
        selectedStage={undefined}
        onSelectStage={vi.fn()}
        onCollapse={vi.fn()}
      />,
    )

    expect(
      within(screen.getByRole('button', { name: /PRD/ })).getByLabelText('1 open comment'),
    ).toBeInTheDocument()
  })

  it('calls onSelectStage with the stage the reader presses', async () => {
    const user = userEvent.setup()
    const { onSelectStage } = renderRail()

    await user.click(screen.getByRole('button', { name: /Architecture/ }))

    expect(onSelectStage).toHaveBeenCalledWith('architecture')
  })

  it('calls onCollapse when the reader presses Hide the stages', async () => {
    const user = userEvent.setup()
    const { onCollapse } = renderRail()

    await user.click(screen.getByRole('button', { name: 'Hide the stages' }))

    expect(onCollapse).toHaveBeenCalledTimes(1)
  })
})
