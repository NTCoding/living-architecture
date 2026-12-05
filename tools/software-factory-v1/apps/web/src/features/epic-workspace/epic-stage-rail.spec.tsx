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
  railRow('problem-definition', 1, 'Problem definition', 'complete', undefined, 'problem-definition'),
  railRow('solution-exploration', 2, 'Solution exploration', 'complete', undefined, 'solution-exploration'),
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
): { readonly onSelectStage: ReturnType<typeof vi.fn>; readonly onCollapse: ReturnType<typeof vi.fn> } {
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
  it('lists eight planning stages omitting legacy approval stages', () => {
    renderRail()

    expect(screen.getByText('Stages (8)')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(8)
    expect(screen.queryByText(/approval/i)).not.toBeInTheDocument()
  })

  it('reads the current stage as one stage with the phase it is in', () => {
    renderRail()

    const current = screen.getByRole('button', { name: /PRD/ })

    expect(within(current).getByText('DRAFTING')).toBeInTheDocument()
    expect(current).toHaveAttribute('aria-current', 'step')
  })

  it('reads a preparing current stage as preparing', () => {
    const preparingRow = railRow(
      'problem-definition',
      1,
      'Problem definition',
      'current',
      { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' },
      'problem-definition',
    )

    renderRail([preparingRow, ...ROWS.slice(1)], 'problem-definition')

    expect(within(screen.getByRole('button', { name: /Problem definition/ })).getByText('PREPARING')).toBeInTheDocument()
  })

  it('carries no phase word on a stage that writes no document', () => {
    const taskCreationRow = railRow('task-creation', 7, 'Task creation', 'current', {
      status: 'drafting',
    })

    renderRail([...ROWS.slice(0, 6), taskCreationRow, ...ROWS.slice(7)], 'task-creation')

    const current = screen.getByRole('button', { name: /Task creation/ })

    expect(within(current).queryByText('DRAFTING')).not.toBeInTheDocument()
    expect(within(current).getByText('·')).toBeInTheDocument()
  })

  it('marks the stages before the current one complete', () => {
    renderRail()

    const completed = screen.getAllByRole('button', { name: /Problem definition|Solution exploration/ })

    expect(completed.map((row) => within(row).getByText('✓'))).toHaveLength(2)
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
        onSelectStage={() => {}}
        onCollapse={() => {}}
      />,
    )

    expect(within(screen.getByRole('button', { name: /PRD/ })).getByText('1')).toBeInTheDocument()
  })

  it('invokes onSelectStage when clicking an enabled stage button', async () => {
    const user = userEvent.setup()
    const { onSelectStage } = renderRail()

    await user.click(screen.getByRole('button', { name: /Architecture/ }))

    expect(onSelectStage).toHaveBeenCalledWith('architecture')
  })

  it('invokes onCollapse when clicking the collapse rail control', async () => {
    const user = userEvent.setup()
    const { onCollapse } = renderRail()

    await user.click(screen.getByRole('button', { name: 'Collapse stage rail' }))

    expect(onCollapse).toHaveBeenCalledTimes(1)
  })
})
