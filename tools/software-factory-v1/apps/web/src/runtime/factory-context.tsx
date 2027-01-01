import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react'
import type { FactoryClient } from './factory-client'
import { isFailureFromFactory } from './factory-http-error'
import { RuntimeReportProvider } from './use-runtime-report'

/** @riviere-role ui-client */
export interface FactoryRuntimeContextValue {
  readonly client: FactoryClient
  readonly refreshTick: number
  readonly serverOffline: boolean
  readonly notifyMutation: () => void
  /** Shows the server as offline, unless the server itself answered that the read failed. */
  readonly reportFailedRead: (error: unknown) => void
  readonly markServerOnline: () => void
}

const FactoryRuntimeContext = createContext<FactoryRuntimeContextValue | null>(null)

/** @riviere-role ui-client */
export interface FactoryClientProviderProps {
  readonly client: FactoryClient
  readonly children: ReactNode
}

/** @riviere-role ui-client */
export function FactoryClientProvider({
  client,
  children,
}: Readonly<FactoryClientProviderProps>): ReactElement {
  const [refreshTick, setRefreshTick] = useState(0)
  const [serverOffline, setServerOffline] = useState(false)
  const missedChangesRef = useRef(false)

  const notifyMutation = useCallback(() => {
    setRefreshTick((previous) => previous + 1)
  }, [])

  const markServerOffline = useCallback(() => {
    missedChangesRef.current = true
    setServerOffline(true)
  }, [])

  const reportFailedRead = useCallback(
    (error: unknown) => {
      if (!isFailureFromFactory(error)) {
        markServerOffline()
      }
    },
    [markServerOffline],
  )

  const markServerOnline = useCallback(() => {
    setServerOffline(false)
  }, [])

  useEffect(() => {
    if (client.subscribe === undefined) {
      return undefined
    }
    return client.subscribe((eventName) => {
      if (eventName === 'connection-lost') {
        markServerOffline()
        return
      }
      setServerOffline(false)
      if (eventName === 'connection-restored' && !missedChangesRef.current) {
        return
      }
      missedChangesRef.current = false
      setRefreshTick((previous) => previous + 1)
    })
  }, [client, markServerOffline])

  const value = useMemo<FactoryRuntimeContextValue>(
    () => ({
      client,
      refreshTick,
      serverOffline,
      notifyMutation,
      reportFailedRead,
      markServerOnline,
    }),
    [client, markServerOnline, notifyMutation, refreshTick, reportFailedRead, serverOffline],
  )

  return (
    <FactoryRuntimeContext.Provider value={value}>
      <RuntimeReportProvider client={client} refreshTick={refreshTick}>
        {children}
      </RuntimeReportProvider>
    </FactoryRuntimeContext.Provider>
  )
}

/** @riviere-role ui-client */
export class MissingFactoryRuntimeError extends Error {
  constructor() {
    super('FactoryClientProvider is required around Living CAD views.')
    this.name = 'MissingFactoryRuntimeError'
  }
}

/** @riviere-role ui-client */
export function useFactoryRuntime(): FactoryRuntimeContextValue {
  const context = useContext(FactoryRuntimeContext)
  if (context === null) {
    throw new MissingFactoryRuntimeError()
  }
  return context
}
