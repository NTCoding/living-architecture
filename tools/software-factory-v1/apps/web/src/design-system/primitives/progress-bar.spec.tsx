import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProgressBar } from './index'

describe('ProgressBar', () => {
  it('reads as one sentence', () => {
    render(<ProgressBar label="Tickets" count="3 of 6 merged" done={3} total={6} />)

    const bar = screen.getByRole('progressbar', { name: 'Tickets, 3 of 6 merged' })
    expect(bar).toHaveAttribute('value', '3')
    expect(bar).not.toHaveClass('cad-progress-done')
  })

  it('looks finished when everything is done', () => {
    render(<ProgressBar label="Tickets" count="6 of 6 merged" done={6} total={6} />)

    expect(screen.getByRole('progressbar')).toHaveClass('cad-progress-done')
  })

  it('stays empty when there is nothing to do', () => {
    render(<ProgressBar label="Tickets" count="No tickets" done={0} total={0} />)

    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('max', '1')
    expect(bar).not.toHaveClass('cad-progress-done')
  })
})
