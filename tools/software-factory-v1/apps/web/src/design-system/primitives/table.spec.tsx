import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DataTable, PlainTable } from './index'

const COLUMNS = [
  { id: 'ticket', label: 'Ticket' },
  { id: 'state', label: 'State' },
  { id: 'time', label: 'Time', numeric: true },
]

describe('DataTable', () => {
  it('opens the row that the person presses', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    render(
      <DataTable
        title="Tickets"
        note="1 of 2 merged"
        columns={COLUMNS}
        rows={[
          { key: '1', cells: { ticket: '#501', state: 'Merged', time: '12m' } },
          { key: '2', cells: { ticket: '#502', state: 'Working', time: '8m' }, onOpen },
        ]}
      />,
    )

    await user.click(screen.getByRole('button', { name: '#502' }))

    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('has its title as a heading, with the note beside it', () => {
    render(<DataTable title="Tickets" note="1 of 2 merged" columns={COLUMNS} rows={[]} />)

    expect(screen.getByRole('region', { name: 'Tickets' })).toHaveTextContent('1 of 2 merged')
  })

  it('needs no note', () => {
    render(<DataTable title="Tickets" columns={COLUMNS} rows={[]} />)

    expect(screen.getByRole('heading', { name: 'Tickets' })).toBeVisible()
  })
})

describe('PlainTable', () => {
  it('shows no button when no row opens anything', () => {
    render(
      <PlainTable
        columns={COLUMNS}
        rows={[{ key: '1', cells: { ticket: '#501', state: 'Merged', time: '12m' } }]}
      />,
    )

    expect(screen.getByRole('row', { name: '#501 Merged 12m' })).toBeVisible()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Open' })).not.toBeInTheDocument()
  })

  it('gives a column the width that it asks for', () => {
    render(
      <PlainTable
        columns={[{ id: 'ticket', label: 'Ticket', width: '40%' }]}
        rows={[{ key: '1', cells: { ticket: '#501' } }]}
      />,
    )

    expect(screen.getByRole('columnheader', { name: 'Ticket' })).toHaveStyle({ width: '40%' })
  })
})
