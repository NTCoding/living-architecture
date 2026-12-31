import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DataTable } from './index'

describe('DataTable', () => {
  it('calls the onClick of the row the reader presses', async () => {
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    render(
      <DataTable
        headerLeft="M1"
        rows={[
          { key: '1', primary: 'Ticket #501', secondary: 'Done' },
          { key: '2', primary: 'Ticket #502', onClick: onRowClick },
        ]}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Ticket #502' }))

    expect(onRowClick).toHaveBeenCalledTimes(1)
  })
})
