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

describe('StageFlowMockupsPage', () => {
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

  it('disables Send answers until all four questions contain answers', () => {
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

  it('transitions notify button from Desynced to Agent notified on click', async () => {
    renderStep(7)

    const notify = screen.getByRole('button', { name: 'Desynced · Notify agent' })
    expect(notify).toBeEnabled()

    await userEvent.click(notify)

    expect(screen.getByRole('button', { name: 'Agent notified' })).toBeDisabled()
  })

  it('says the agent is synced while nothing has been edited', () => {
    renderStep(6)

    expect(screen.getByRole('button', { name: 'Agent synced' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Desynced · Notify agent' })).not.toBeInTheDocument()
  })

  it('displays PREPARING banner headline at micro-step 5 prior to drafting', () => {
    const preparing = render(
      <MemoryRouter initialEntries={['/__mockups/stage-flow?step=5']}>
        <StageFlowMockupsPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('STAGE 1 OF 8 · PROBLEM DEFINITION · PREPARING')).toBeInTheDocument()
    preparing.unmount()
  })

  it('displays DRAFTING banner headline at micro-step 6 once draft exists', () => {
    renderStep(6)

    expect(screen.getByText('STAGE 1 OF 8 · PROBLEM DEFINITION · DRAFTING')).toBeInTheDocument()
  })
})
