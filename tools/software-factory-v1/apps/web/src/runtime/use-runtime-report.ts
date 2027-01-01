import { useEffect, useState } from 'react'
import type { FactoryRuntimeReport } from './factory-client'
import { useFactoryRuntime } from './factory-context'

const TIME_BETWEEN_READS = 5_000

/** @riviere-role ui-client */
export interface RuntimeReportReading {
  readonly report: FactoryRuntimeReport
  readonly readAt: number
}

/**
 * @riviere-role ui-client
 * What this run is and when an agent last looked for work, read again every few seconds because an
 * agent that connects changes no data the page listens to. The browser demo has no report.
 */
export function useRuntimeReport(): RuntimeReportReading | undefined {
  const { client, refreshTick } = useFactoryRuntime()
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

  return reading
}
