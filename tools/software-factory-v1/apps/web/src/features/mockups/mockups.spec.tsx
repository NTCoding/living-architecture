import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { PlanningMockupsPage } from './planning-mockups-page'
import { StageFlowMockupsPage } from './stage-flow-mockups-page'

function renderAt(path: string, page: typeof PlanningMockupsPage): void {
  render(
    <MemoryRouter initialEntries={[path]}>
      {page === PlanningMockupsPage ? <PlanningMockupsPage /> : <StageFlowMockupsPage />}
    </MemoryRouter>,
  )
}

describe('planning mockup pages', () => {
  it('renders every planning stage from 1 to 10', () => {
    for (const stage of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const view = render(
        <MemoryRouter initialEntries={[`/__mockups/planning?stage=${String(stage)}`]}>
          <PlanningMockupsPage />
        </MemoryRouter>,
      )
      expect(screen.getByRole('region', { name: 'Planning workspace mockups' })).toBeInTheDocument()
      view.unmount()
    }
  })

  it('falls back to the first stage when the stage is unknown', () => {
    renderAt('/__mockups/planning?stage=nonsense', PlanningMockupsPage)

    expect(screen.getByText(/STAGE 1 OF 10 · PROBLEM DEFINITION/)).toBeInTheDocument()
  })

  it('shows the open comments margin at the approval stage', () => {
    renderAt('/__mockups/planning?stage=4', PlanningMockupsPage)

    expect(screen.getByText('C-04 · Requirements')).toBeInTheDocument()
    expect(screen.getByText('C-03 · Problem summary')).toBeInTheDocument()
  })

  it('shows the open questions margin at the architecture stage', () => {
    renderAt('/__mockups/planning?stage=5', PlanningMockupsPage)

    expect(screen.getByText('1 OPEN · SECTION 3')).toBeInTheDocument()
  })

  it('renders every micro step of the interview shape', () => {
    for (const step of [1, 2, 3, 4, 5]) {
      const view = render(
        <MemoryRouter initialEntries={[`/__mockups/stage-flow?step=${String(step)}`]}>
          <StageFlowMockupsPage />
        </MemoryRouter>,
      )
      expect(screen.getByRole('region', { name: 'Stage flow mockups' })).toBeInTheDocument()
      view.unmount()
    }
  })

  it('falls back to the first micro step when the step is unknown', () => {
    render(
      <MemoryRouter initialEntries={['/__mockups/stage-flow?step=99']}>
        <StageFlowMockupsPage />
      </MemoryRouter>,
    )

    expect(screen.getByText(/The agent asks one question at a time/)).toBeInTheDocument()
  })

  it('blocks approval while a comment is open and while the agent has a question about an edit', () => {
    const withComment = render(
      <MemoryRouter initialEntries={['/__mockups/stage-flow?step=4']}>
        <StageFlowMockupsPage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: 'Approve problem definition' })).toBeDisabled()
    withComment.unmount()

    render(
      <MemoryRouter initialEntries={['/__mockups/stage-flow?step=5']}>
        <StageFlowMockupsPage />
      </MemoryRouter>,
    )
    expect(screen.getByText(/cannot be approved yet/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve problem definition' })).toBeDisabled()
  })
})
