import type { PlanOnGitHub } from '@software-factory/issue-tracking-published-language'
import { useEffect, useState, type ReactElement } from 'react'
import { ErrorNotice } from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'

/**
 * Tells the person that the agents can't read the plan of the epic yet. The ticket has everything
 * that the agents need, so the person can start it anyway.
 * @riviere-role ui-component
 */
export function PlanNotOnMainNotice({
  epicSlug,
}: Readonly<{ readonly epicSlug: string }>): ReactElement | null {
  const { client } = useFactoryRuntime()
  const [plan, setPlan] = useState<PlanOnGitHub | undefined>(undefined)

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
        console.info('GitHub did not say where the plan is.', epicSlug, error)
      })
    return () => {
      tracker.cancelled = true
    }
  }, [client, epicSlug])

  if (plan === undefined || plan.status === 'on-main') {
    return null
  }
  return (
    <ErrorNotice
      severity="warning"
      title="The plan is not on the main branch"
      message="The agents can read this ticket, but not your latest planning documents."
      action={
        <a
          href={`/epics/${epicSlug}`}
          className="shrink-0 text-body font-medium text-[var(--cad-blue-ink)] underline"
        >
          Open the epic
        </a>
      }
    />
  )
}
