import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
    for (const step of [1, 2, 3, 4, 5, 6, 7]) {
      const view = render(
        <MemoryRouter initialEntries={[`/__mockups/stage-flow?step=${String(step)}`]}>
          <StageFlowMockupsPage />
        </MemoryRouter>,
      )
      expect(screen.getByRole('region', { name: 'Stage flow mockups' })).toBeInTheDocument()
      view.unmount()
    }
  })

  it('opens the comment full size on the last step', () => {
    renderStep(8)

    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('falls back to the first step when the step is unknown', () => {
    renderStep(99)

    expect(screen.getByText(/answer them in any order/)).toBeInTheDocument()
  })

  it('saves the whole questionnaire once, and only once every question has an answer', () => {
    renderStep(1)

    expect(screen.getAllByText('Your answer')).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'Send the answers' })).toBeDisabled()
  })

  it('keeps the send control disabled while a question is unanswered', () => {
    renderStep(2)

    expect(screen.getByRole('button', { name: 'Send the answers' })).toBeDisabled()
  })

  it('sends the answers once every question has one', () => {
    renderStep(3)

    expect(screen.getByRole('button', { name: 'Send the answers' })).toBeEnabled()
  })

  it('keeps the agent out of the draft until it has asked its follow ups', () => {
    renderStep(4)

    expect(screen.getByText(/Round 2 · the agent needs 2 more answers/)).toBeInTheDocument()
    expect(screen.queryByText('1. Who has the problem')).not.toBeInTheDocument()
  })

  it('shows the agent state in one icon, and it turns green once you press it', async () => {
    renderStep(7)

    const notify = screen.getByRole('button', { name: 'Notify the agent' })
    expect(notify).toBeEnabled()

    await userEvent.click(notify)

    expect(screen.getByRole('button', { name: 'The agent has read this page' })).toBeDisabled()
  })

  it('says the agent has read the page while nothing has been edited', () => {
    renderStep(6)

    expect(screen.getByRole('button', { name: 'The agent has read this page' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Notify the agent' })).not.toBeInTheDocument()
  })

  it('reads as one step with its phase, and turns to drafting once the draft exists', () => {
    const preparing = render(
      <MemoryRouter initialEntries={['/__mockups/stage-flow?step=5']}>
        <StageFlowMockupsPage />
      </MemoryRouter>,
    )
    expect(screen.getByText('STAGE 1 OF 8 · PROBLEM DEFINITION · PREPARING')).toBeInTheDocument()
    preparing.unmount()

    renderStep(6)

    expect(screen.getByText('STAGE 1 OF 8 · PROBLEM DEFINITION · DRAFTING')).toBeInTheDocument()
  })
})
