import type { PlanOnGitHub } from '@software-factory/issue-tracking-published-language'
import { useEffect, useState } from 'react'
import { useFactoryRuntime } from '../../runtime/factory-context'

/** @riviere-role ui-state-hook */
export interface PlanOnGitHubState {
  /** Undefined until GitHub has answered. */
  readonly plan: PlanOnGitHub | undefined
  readonly problem: string | undefined
  readonly busy: boolean
  readonly putOnGitHub: () => Promise<void>
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : 'The factory gave no reason.'
}

/** @riviere-role ui-state-hook */
export function usePlanOnGitHub(epicSlug: string): PlanOnGitHubState {
  const { client, refreshTick } = useFactoryRuntime()
  const [plan, setPlan] = useState<PlanOnGitHub | undefined>(undefined)
  const [problem, setProblem] = useState<string | undefined>(undefined)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const tracker = { cancelled: false }
    client
      .getPlanOnGitHub(epicSlug)
      .then((loaded) => {
        if (!tracker.cancelled) {
          setPlan(loaded)
        }
      })
      .catch((error: unknown) => {
        if (!tracker.cancelled) {
          setProblem(reasonOf(error))
        }
      })
    return () => {
      tracker.cancelled = true
    }
  }, [client, epicSlug, refreshTick])

  async function putOnGitHub(): Promise<void> {
    setBusy(true)
    setProblem(undefined)
    try {
      await client.putPlanOnGitHub(epicSlug)
      setPlan(await client.getPlanOnGitHub(epicSlug))
    } catch (error) {
      setProblem(reasonOf(error))
    } finally {
      setBusy(false)
    }
  }

  return { plan, problem, busy, putOnGitHub }
}
