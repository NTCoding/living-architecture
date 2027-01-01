import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CollapsibleStageRail } from './collapsible-stage-rail'

function renderStages(): void {
  render(
    <CollapsibleStageRail
      rows={[
        {
          stage: 'prd',
          ordinal: 3,
          label: 'PRD',
          agentWork: 'Writes the PRD.',
          state: 'current',
          documentType: 'prd',
          phase: { status: 'drafting' },
        },
      ]}
      threads={[]}
      agentIsAbsent={false}
      selectedStage="prd"
      onSelectStage={vi.fn()}
    />,
  )
}

describe('CollapsibleStageRail', () => {
  it('shows the stages at first', () => {
    renderStages()

    expect(screen.getByRole('navigation', { name: 'Planning stages' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Stages' })).not.toBeInTheDocument()
  })

  it('leaves only a tab when the person hides the stages', async () => {
    renderStages()

    await userEvent.click(screen.getByRole('button', { name: 'Hide the stages' }))

    expect(screen.queryByRole('navigation', { name: 'Planning stages' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Stages' })).toBeInTheDocument()
  })

  it('shows the stages again when the person presses the tab', async () => {
    renderStages()
    await userEvent.click(screen.getByRole('button', { name: 'Hide the stages' }))

    await userEvent.click(screen.getByRole('button', { name: 'Stages' }))

    expect(screen.getByRole('navigation', { name: 'Planning stages' })).toBeInTheDocument()
  })
})
