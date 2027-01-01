import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useRunningTimeTick } from './use-running-time-tick'

describe('useRunningTimeTick', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    { isRunning: true, ticks: 3 },
    { isRunning: false, ticks: 0 },
  ])(
    'has gone up $ticks times after 30 seconds when running is $isRunning',
    ({ isRunning, ticks }) => {
      const { result } = renderHook(() => useRunningTimeTick(isRunning))

      act(() => {
        vi.advanceTimersByTime(30_000)
      })

      expect(result.current).toBe(ticks)
    },
  )

  it('stops when the work is done', () => {
    const { result, rerender } = renderHook(
      ({ isRunning }: { readonly isRunning: boolean }) => useRunningTimeTick(isRunning),
      { initialProps: { isRunning: true } },
    )
    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    rerender({ isRunning: false })

    act(() => {
      vi.advanceTimersByTime(30_000)
    })

    expect(result.current).toBe(1)
  })
})
