import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BoardColumn } from './index'

describe('BoardColumn', () => {
  it('counts its cards', () => {
    render(
      <BoardColumn title="Planning" emptyText="Create a new epic.">
        {['One epic', 'Another epic'].map((title) => (
          <p key={title}>{title}</p>
        ))}
      </BoardColumn>,
    )

    expect(screen.getByRole('heading')).toHaveTextContent('Planning2')
    expect(screen.queryByText('Create a new epic.')).not.toBeInTheDocument()
  })

  it('says how a card gets here while it has none', () => {
    render(
      <BoardColumn title="Planning" emptyText="Create a new epic.">
        {[]}
      </BoardColumn>,
    )

    expect(screen.getByRole('region', { name: 'Planning' })).toHaveTextContent(
      'Planning0Create a new epic.',
    )
  })
})
