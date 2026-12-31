import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button, EmptyState } from './index'

describe('EmptyState', () => {
  it('shows its title as a heading', () => {
    render(<EmptyState title="Empty" description="Nothing queued" />)

    expect(screen.getByRole('heading', { name: 'Empty' })).toBeInTheDocument()
  })

  it('shows its description', () => {
    render(<EmptyState title="Empty" description="Nothing queued" />)

    expect(screen.getByText('Nothing queued')).toBeInTheDocument()
  })

  it('offers the action it is given', () => {
    render(
      <EmptyState title="Empty" description="Nothing queued" action={<Button>Retry</Button>} />,
    )

    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
})
