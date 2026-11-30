import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { StageFlowMockupsPage } from './stage-flow-mockups-page'

function renderStep(step: number): void {
  render(
    <MemoryRouter initialEntries={[`/__mockups/stage-flow?step=${String(step)}`]}>
      <StageFlowMockupsPage />
    </MemoryRouter>,
  )
}

describe('stage flow mockups', () => {
  it('renders every micro step', () => {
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

  it('falls back to the first step when the step is unknown', () => {
    renderStep(99)

    expect(screen.getByText(/answer them in any order/)).toBeInTheDocument()
  })

  it('shows the four starting questions with no answers', () => {
    renderStep(1)

    expect(screen.getAllByText('NOT ANSWERED')).toHaveLength(4)
  })

  it('keeps the agent out of the loop until it is told about an edit', () => {
    const beforeEdit = render(
      <MemoryRouter initialEntries={['/__mockups/stage-flow?step=4']}>
        <StageFlowMockupsPage />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('button', { name: 'Notify the agent' })).not.toBeInTheDocument()
    beforeEdit.unmount()

    renderStep(5)
    expect(screen.getByRole('button', { name: 'Notify the agent' })).toBeInTheDocument()
  })

  it('shows one Notify the agent control once the page has been edited', () => {
    renderStep(5)

    expect(screen.getByRole('button', { name: 'Notify the agent' })).toBeInTheDocument()
    expect(screen.getByText('Edited since the agent last read it')).toBeInTheDocument()
  })
})
