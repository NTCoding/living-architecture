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
  railRow('task-creation', 7, 'Task creation', 'locked', undefined),
  railRow('planning-complete', 8, 'Planning complete', 'locked', undefined),
]

function renderRail(
  rows: readonly PlanningStageRailRow[] = ROWS,
  selectedStage: PlanningStageRailRow['stage'] | undefined = 'prd',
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

    expect(screen.getByText('Stages (8)')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(8)
  })

  it('lists no approval stage', () => {
    renderRail()

    expect(screen.queryByText(/approval/i)).not.toBeInTheDocument()
  })

  it('shows the phase of the current stage', () => {
    renderRail()

    expect(
      within(screen.getByRole('button', { name: /PRD/ })).getByText('REVIEW'),
    ).toBeInTheDocument()
  })

  it('marks the current stage as the current step', () => {
    renderRail()

    expect(screen.getByRole('button', { name: /PRD/ })).toHaveAttribute('aria-current', 'step')
  })

  it('shows QUESTIONS on the current stage while it waits for the answers of the reader', () => {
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
      within(screen.getByRole('button', { name: /Problem definition/ })).getByText('QUESTIONS'),
    ).toBeInTheDocument()
  })

  it('shows a dot instead of a phase on a stage that writes no document', () => {
    const taskCreationRow = railRow('task-creation', 7, 'Task creation', 'current', {
      status: 'drafting',
    })

    renderRail([...ROWS.slice(0, 6), taskCreationRow, ...ROWS.slice(7)], 'task-creation')

    const current = screen.getByRole('button', { name: /Task creation/ })

    expect(within(current).queryByText('REVIEW')).not.toBeInTheDocument()
    expect(within(current).getByText('·')).toBeInTheDocument()
  })

  it('ticks the stages before the current one', () => {
    renderRail()

    const completed = screen.getAllByRole('button', {
      name: /Problem definition|Solution exploration/,
    })

    expect(completed.map((row) => within(row).getByText('✓'))).toHaveLength(2)
  })

  it('ticks the last stage once the planning is complete', () => {
    const finished = ROWS.map((row) => ({
      ...row,
      state: row.stage === 'planning-complete' ? ('current' as const) : ('complete' as const),
      phase: undefined,
    }))

    renderRail(finished, 'planning-complete')

    expect(screen.getAllByText('✓')).toHaveLength(8)
  })

  it('counts the open threads of a stage beside it', () => {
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
        selectedStage={undefined}
        onSelectStage={vi.fn()}
        onCollapse={vi.fn()}
      />,
    )

    expect(within(screen.getByRole('button', { name: /PRD/ })).getByText('1')).toBeInTheDocument()
  })

  it('calls onSelectStage with the stage the reader presses', async () => {
    const user = userEvent.setup()
    const { onSelectStage } = renderRail()

    await user.click(screen.getByRole('button', { name: /Architecture/ }))

    expect(onSelectStage).toHaveBeenCalledWith('architecture')
  })

  it('calls onCollapse when the reader presses Collapse stage rail', async () => {
    const user = userEvent.setup()
    const { onCollapse } = renderRail()

    await user.click(screen.getByRole('button', { name: 'Collapse stage rail' }))

    expect(onCollapse).toHaveBeenCalledTimes(1)
  })
})
