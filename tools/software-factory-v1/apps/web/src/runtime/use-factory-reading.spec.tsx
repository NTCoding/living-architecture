import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { subscribedFactoryClient } from '../shell/__fixtures__/subscribed-factory-client'
import { createMemoryStorage } from './__fixtures__/memory-storage'
import { FactoryClientProvider } from './factory-context'
import type { FactoryClient } from './factory-client'
import { LocalFactoryClient } from './local-factory-client'
import { useFactoryReading } from './use-factory-reading'

class TestReadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TestReadError'
  }
}

type ChangeListener = Parameters<NonNullable<FactoryClient['subscribe']>>[0]

function changingFactory() {
  const listeners: ChangeListener[] = []
  const client = subscribedFactoryClient(
    new LocalFactoryClient({ storage: createMemoryStorage() }),
    (listener) => {
      listeners.push(listener)
      return () => undefined
    },
  )
  return {
    wrapper: ({ children }: Readonly<{ readonly children: ReactNode }>): ReactElement => (
      <FactoryClientProvider client={client}>{children}</FactoryClientProvider>
    ),
    change: () => {
      act(() => {
        listeners.forEach((listener) => {
          listener('planning-changed')
        })
      })
    },
  }
}

function heldAnswers() {
  const waiting: ((answer: string) => void)[] = []
  return {
    read: vi.fn(
      () =>
        new Promise<string>((resolve) => {
          waiting.push(resolve)
        }),
    ),
    answer: async (text: string) => {
      await act(async () => {
        waiting.shift()?.(text)
        await Promise.resolve()
      })
    },
  }
}

describe('useFactoryReading', () => {
  it('shows an answer that comes after the next change', async () => {
    const factory = changingFactory()
    const { read, answer } = heldAnswers()
    const { result } = renderHook(() => useFactoryReading(read, 'No answer.'), {
      wrapper: factory.wrapper,
    })
    factory.change()

    await answer('first')

    expect(result.current.value).toBe('first')
  })

  it('shows the answer that knows the last change', async () => {
    const factory = changingFactory()
    const { read, answer } = heldAnswers()
    const { result } = renderHook(() => useFactoryReading(read, 'No answer.'), {
      wrapper: factory.wrapper,
    })
    factory.change()
    await answer('first')

    await answer('second')

    expect(result.current.value).toBe('second')
  })

  it('stays loading until the first read has ended', async () => {
    const { read, answer } = heldAnswers()
    const { result } = renderHook(() => useFactoryReading(read, 'No answer.'), {
      wrapper: changingFactory().wrapper,
    })
    const loadingBefore = result.current.loading

    await answer('first')

    expect([loadingBefore, result.current.loading]).toStrictEqual([true, false])
  })

  it('leaves out the answer to an earlier question', async () => {
    const earlier = heldAnswers()
    const later = heldAnswers()
    const { result, rerender } = renderHook(
      ({ read }: { readonly read: () => Promise<string> }) => useFactoryReading(read, 'No answer.'),
      { wrapper: changingFactory().wrapper, initialProps: { read: earlier.read } },
    )
    rerender({ read: later.read })
    await later.answer('later')

    await earlier.answer('earlier')

    expect(result.current.value).toBe('later')
  })

  it.each([
    { failure: new TestReadError('The disk is full.'), message: 'The disk is full.' },
    { failure: 'no reason', message: 'No answer.' },
  ])('keeps the last answer and reports "$message" when a later read fails', async (example) => {
    const factory = changingFactory()
    const read = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce('first')
      .mockRejectedValueOnce(example.failure)
    const { result } = renderHook(() => useFactoryReading(read, 'No answer.'), {
      wrapper: factory.wrapper,
    })
    await waitFor(() => {
      expect(result.current.value).toBe('first')
    })

    factory.change()

    await waitFor(() => {
      expect(result.current.errorMessage).toBe(example.message)
    })
    expect(result.current.value).toBe('first')
  })

  it('is loading without an error after a retry', async () => {
    const read = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new TestReadError('The disk is full.'))
      .mockReturnValueOnce(new Promise<string>(() => undefined))
    const { result } = renderHook(() => useFactoryReading(read, 'No answer.'), {
      wrapper: changingFactory().wrapper,
    })
    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    act(() => {
      result.current.retry()
    })

    expect(result.current).toMatchObject({ loading: true, errorMessage: undefined })
  })
})
