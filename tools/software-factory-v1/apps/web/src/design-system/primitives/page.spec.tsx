import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Page } from './index'

describe('Page', () => {
  it('shows its title and its work', () => {
    render(<Page title="Planning">The board</Page>)

    expect(screen.getByRole('heading', { level: 1, name: 'Planning' })).toBeVisible()
    expect(screen.getByText('The board')).toBeVisible()
  })

  it('shows everything about the thing on the page in its head', () => {
    render(
      <Page
        title="Persist checkpoints"
        description="A ticket of Extraction Workflows."
        back={<a href="/in-progress">In progress</a>}
        status={<span>Working</span>}
        actions={<button type="button">Stop</button>}
        details={<p>12m 20s</p>}
      >
        The steps
      </Page>,
    )

    expect(screen.getByRole('banner')).toHaveTextContent(
      'In progressPersist checkpointsWorkingA ticket of Extraction Workflows.Stop12m 20s',
    )
  })
})
