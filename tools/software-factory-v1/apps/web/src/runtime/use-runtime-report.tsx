import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react'
import type { FactoryClient, FactoryRuntimeReport } from './factory-client'

const TIME_BETWEEN_READS = 5_000

/** @riviere-role ui-client */
export interface RuntimeReportReading {
  readonly report: FactoryRuntimeReport
  readonly readAt: number
}

const RuntimeReportContext = createContext<RuntimeReportReading | undefined>(undefined)

/** @riviere-role ui-client */
export interface RuntimeReportProviderProps {
  readonly client: FactoryClient
  readonly refreshTick: number
  readonly children: ReactNode
}

/**
 * @riviere-role ui-client
 * Reads what this factory is and when an agent last looked for work. It reads again every few
 * seconds, because an agent that connects changes no data the page listens to. All pages share the
 * reading, so a page that opens knows at once whether an agent is there.
 */
export function RuntimeReportProvider({
  client,
  refreshTick,
  children,
}: Readonly<RuntimeReportProviderProps>): ReactElement {
  const [reading, setReading] = useState<RuntimeReportReading | undefined>(undefined)

  useEffect(() => {
    if (client.getRuntimeReport === undefined) {
      return undefined
    }
    const page = { left: false }
    async function read(): Promise<void> {
      const report = await client.getRuntimeReport?.().catch(() => undefined)
      if (!page.left && report !== undefined) {
        setReading({ report, readAt: Date.now() })
      }
    }
    void read()
    const timer = window.setInterval(() => {
      void read()
    }, TIME_BETWEEN_READS)
    return () => {
      page.left = true
      window.clearInterval(timer)
    }
  }, [client, refreshTick])

  return <RuntimeReportContext.Provider value={reading}>{children}</RuntimeReportContext.Provider>
}

/**
 * @riviere-role ui-client
 * Undefined until the factory answers. The browser demo has no report at all.
 */
export function useRuntimeReport(): RuntimeReportReading | undefined {
  return useContext(RuntimeReportContext)
}
