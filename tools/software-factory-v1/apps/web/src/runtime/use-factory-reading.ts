import { useCallback, useEffect, useRef, useState } from 'react'
import { useFactoryRuntime } from './factory-context'
import { RepeatedRead } from './repeated-read'

/** @riviere-role ui-client */
export interface FactoryReading<Value> {
  /** The newest answer. It stays while the page reads again, and when a later read fails. */
  readonly value: Value | undefined
  /** True until the first read, or the first one after a retry, has ended. */
  readonly loading: boolean
  readonly errorMessage: string | undefined
  readonly readAgain: () => void
  readonly retry: () => void
}

/**
 * @riviere-role ui-client
 * Reads something from the factory and reads it again after each change. Each answer is shown, even
 * when the next change came before it, so a plan that changes all the time never leaves a page empty.
 * Keep `read` stable with useCallback, because another `read` starts a new reading.
 */
export function useFactoryReading<Value>(
  read: () => Promise<Value>,
  failureWithoutReason: string,
): FactoryReading<Value> {
  const { refreshTick, reportFailedRead, markServerOnline } = useFactoryRuntime()
  const [value, setValue] = useState<Value | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)
  const repeatedReadRef = useRef<RepeatedRead | undefined>(undefined)

  useEffect(() => {
    const repeatedRead = new RepeatedRead(async () => {
      try {
        const answer = await read()
        if (repeatedRead.isStopped()) {
          return
        }
        setValue(() => answer)
        setErrorMessage(undefined)
        markServerOnline()
      } catch (error) {
        if (repeatedRead.isStopped()) {
          return
        }
        setErrorMessage(error instanceof Error ? error.message : failureWithoutReason)
        reportFailedRead(error)
      }
      setLoading(false)
    })
    repeatedReadRef.current = repeatedRead
    setLoading(true)
    return () => {
      repeatedRead.stop()
    }
  }, [failureWithoutReason, markServerOnline, read, reportFailedRead])

  const readAgain = useCallback(() => {
    void repeatedReadRef.current?.readAgain()
  }, [])

  const retry = useCallback(() => {
    setErrorMessage(undefined)
    setLoading(true)
    readAgain()
  }, [readAgain])

  useEffect(() => {
    readAgain()
  }, [read, readAgain, refreshTick])

  return { value, loading, errorMessage, readAgain, retry }
}
