import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useReadWhileRunning } from './use-read-while-running'

describe('useReadWhileRunning', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    { isRunning: true, reads: 3 },
    { isRunning: false, reads: 0 },
  ])(
    'has read $reads times after 30 seconds when running is $isRunning',
    ({ isRunning, reads }) => {
      const readAgain = vi.fn()
      renderHook(() => {
        useReadWhileRunning(isRunning, readAgain)
      })

      act(() => {
        vi.advanceTimersByTime(30_000)
      })

      expect(readAgain).toHaveBeenCalledTimes(reads)
    },
  )

  it('stops when the work is done', () => {
    const readAgain = vi.fn()
    const { rerender } = renderHook(
      ({ isRunning }: { readonly isRunning: boolean }) => {
        useReadWhileRunning(isRunning, readAgain)
      },
      { initialProps: { isRunning: true } },
    )
    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    rerender({ isRunning: false })

    act(() => {
      vi.advanceTimersByTime(30_000)
    })

    expect(readAgain).toHaveBeenCalledTimes(1)
  })
})
