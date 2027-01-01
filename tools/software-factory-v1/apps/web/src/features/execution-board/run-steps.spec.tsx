import type { StepTiming } from '@software-factory/execution-telemetry-published-language'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { startedRun } from './__fixtures__/started-run'
import { RunSteps } from './run-steps'

const SETUP: StepTiming = {
  step: 'setup',
  label: 'Setup',
  durationSeconds: 120,
  isAnomaly: false,
  status: 'completed',
}

describe('RunSteps', () => {
  it.each([
    { status: 'queued', title: 'The agents have not started yet' },
    { status: 'completed', title: 'No steps recorded' },
  ] as const)('shows “$title” for a $status ticket without steps', ({ status, title }) => {
    render(<RunSteps run={startedRun({ status })} />)

    expect(screen.getByText(title)).toBeVisible()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('shows how long each step took, with a note for a step that is not finished', () => {
    render(
      <RunSteps
        run={startedRun({
          steps: [SETUP, { ...SETUP, step: 'implement', label: 'Implementing', status: 'failed' }],
        })}
      />,
    )

    const steps = within(screen.getByRole('list', { name: 'Steps of the ticket' })).getAllByRole(
      'listitem',
    )

    expect(steps.map((step) => step.textContent)).toStrictEqual([
      'Setup2m 0s',
      'Implementing2m 0sFailed',
    ])
  })

  it('shows what each reviewer decided', () => {
    render(
      <RunSteps
        run={startedRun({
          steps: [SETUP],
          verdicts: [
            { reviewer: 'arch', status: 'passed' },
            { reviewer: 'bugs', status: 'findings' },
            { reviewer: 'task-check', status: 'waiting' },
            { reviewer: 'coderabbit', status: 'pending' },
          ],
        })}
      />,
    )

    const reviews = within(
      screen.getByRole('list', { name: 'Reviews of the pull request' }),
    ).getAllByRole('listitem')

    expect(reviews.map((review) => review.textContent)).toStrictEqual([
      'Architecture reviewApproved',
      'Bug reviewHas comments',
      'Ticket checkReviewing',
      'CodeRabbitNot started',
    ])
  })

  it('leaves out the reviews while no reviewer has the pull request', () => {
    render(<RunSteps run={startedRun({ steps: [SETUP] })} />)

    expect(screen.queryByRole('heading', { name: 'Reviews' })).not.toBeInTheDocument()
  })
})
