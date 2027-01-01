import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SegmentedControl } from './index'

describe('SegmentedControl', () => {
  it('calls onValueChange with the value of the segment the person presses', async () => {
    const user = userEvent.setup()
    const onSegmentChange = vi.fn()
    render(
      <SegmentedControl
        ariaLabel="Grouping"
        options={[
          { value: 'a', label: 'Board' },
          { value: 'b', label: 'List' },
        ]}
        value="a"
        onValueChange={onSegmentChange}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'List' }))

    expect(onSegmentChange).toHaveBeenCalledWith('b')
  })
})
