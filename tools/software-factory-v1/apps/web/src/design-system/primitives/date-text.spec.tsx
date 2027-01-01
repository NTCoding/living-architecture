import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DateText } from './index'

describe('DateText', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 10, 28, 15, 0) })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    [new Date(2026, 10, 28, 9, 5), 'today, 09:05'],
    [new Date(2026, 9, 3, 9, 5), '3 Oct'],
    [new Date(2025, 9, 3, 9, 5), '3 Oct 2025'],
  ])('writes %s as %s', (date, text) => {
    render(<DateText iso={date.toISOString()} />)

    expect(screen.getByText(text)).toHaveAttribute('datetime', date.toISOString())
  })

  it('shows the exact time when the pointer rests on it', () => {
    render(<DateText iso={new Date(2026, 9, 3, 9, 5).toISOString()} />)

    expect(screen.getByTitle('3 October 2026 at 09:05')).toHaveTextContent('3 Oct')
  })
})
