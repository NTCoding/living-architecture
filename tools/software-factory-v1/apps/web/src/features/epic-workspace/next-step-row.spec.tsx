import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { NextStepRow } from './next-step-row'

describe('NextStepRow', () => {
  it('shows a step with its explanation and its button', () => {
    render(
      <ul>
        <NextStepRow
          title="Implement the tickets"
          text="The agents write the code."
          action={<button type="button">Open the tickets</button>}
        />
      </ul>,
    )

    const step = within(screen.getByRole('listitem'))
    expect(step.getByRole('heading', { name: 'Implement the tickets' })).toBeInTheDocument()
    expect(step.getByText('The agents write the code.')).toBeInTheDocument()
    expect(step.getByRole('button', { name: 'Open the tickets' })).toBeInTheDocument()
  })

  it('shows a step that has no button', () => {
    render(
      <ul>
        <NextStepRow title="The plan is on GitHub" text="The agents can read it." />
      </ul>,
    )

    expect(screen.getByRole('listitem')).toHaveTextContent('The agents can read it.')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
