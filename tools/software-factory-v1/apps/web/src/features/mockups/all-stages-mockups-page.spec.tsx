import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AllStagesMockupsPage } from './all-stages-mockups-page'

function renderStage(stage: number): void {
  render(
    <MemoryRouter initialEntries={[`/__mockups/all-stages?stage=${String(stage)}`]}>
      <AllStagesMockupsPage />
    </MemoryRouter>,
  )
}

describe('AllStagesMockupsPage', () => {
  it('lists eight stages, one step per document', () => {
    renderStage(4)

    const rail = screen.getByRole('navigation', { name: 'Mockup stage rail' })
    expect(within(rail).getAllByRole('listitem')).toHaveLength(8)
    expect(within(rail).getByText('Stages (8)')).toBeInTheDocument()
  })

  it('has no drafting or approval step left in the rail', () => {
    renderStage(4)

    const rail = screen.getByRole('navigation', { name: 'Mockup stage rail' })
    expect(within(rail).queryByText('PRD drafting')).not.toBeInTheDocument()
    expect(within(rail).queryByText('PRD approval')).not.toBeInTheDocument()
    expect(within(rail).queryByText('Architecture approval')).not.toBeInTheDocument()
  })

  it('shows the architecture step in its drafting phase at stage four', () => {
    renderStage(4)

    expect(screen.getByText('STAGE 4 OF 8 · ARCHITECTURE · DRAFTING')).toBeInTheDocument()
  })

  it('names the last stage without a phase, because nothing is drafted there', () => {
    renderStage(8)

    expect(screen.getByText('STAGE 8 OF 8 · PLANNING COMPLETE')).toBeInTheDocument()
  })
})
