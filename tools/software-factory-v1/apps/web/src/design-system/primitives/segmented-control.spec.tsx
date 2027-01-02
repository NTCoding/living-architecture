import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SegmentedControl } from './index'

describe('SegmentedControl', () => {
  it('calls onValueChange with the value of the segment the reader presses', async () => {
    const user = userEvent.setup()
    const onSegmentChange = vi.fn()
    render(
      <SegmentedControl
        ariaLabel="Grouping"
        options={[
          { value: 'a', label: '5 GROUPED' },
          { value: 'b', label: '10 STAGES' },
        ]}
        value="a"
        onValueChange={onSegmentChange}
      />,
    )

    await user.click(screen.getByRole('button', { name: '10 STAGES' }))

    expect(onSegmentChange).toHaveBeenCalledWith('b')
  })
})
