import type {
  PlanningStage,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { useCallback, useRef, useState } from 'react'
import { useFactoryRuntime } from '../../runtime/factory-context'
import type { FactoryTransitionStagePayload } from '../../runtime/factory-client'

/** @riviere-role ui-state-hook */
export interface StageMoves {
  readonly refusal: string | undefined
  readonly onRevisionShown: (revision: string) => void
  readonly approve: () => Promise<void>
  readonly returnTo: (stage: PlanningStage) => Promise<void>
  readonly ship: () => Promise<void>
}

/**
 * @riviere-role ui-state-hook
 * The three ways a person moves an epic: they approve its current stage, take it back to an earlier
 * one, or mark it as shipped. An approval has the revision of the document the page shows, so the
 * factory can refuse when the document changed after the person read it.
 */
export function useStageMoves(input: {
  readonly epicSlug: string
  readonly row: PlanningStageRailRow | undefined
  readonly runBusyAction: (task: () => Promise<void>) => Promise<void>
  readonly onMoved: () => void
}): StageMoves {
  const { client } = useFactoryRuntime()
  const readRevisionRef = useRef<string | undefined>(undefined)
  const [refusal, setRefusal] = useState<string | undefined>(undefined)

  const onRevisionShown = useCallback((revision: string): void => {
    readRevisionRef.current = revision
  }, [])

  async function move(payload: Omit<FactoryTransitionStagePayload, 'epicSlug'>): Promise<void> {
    await input.runBusyAction(async () => {
      try {
        await client.transitionEpicStage({ epicSlug: input.epicSlug, ...payload })
        setRefusal(undefined)
        input.onMoved()
      } catch (error) {
        setRefusal(error instanceof Error ? error.message : 'The factory gave no reason.')
      }
    })
  }

  return {
    refusal,
    onRevisionShown,
    approve: () =>
      move({
        action: 'approve-draft',
        ...(input.row?.documentType === undefined ? {} : { readRevision: readRevisionRef.current }),
      }),
    returnTo: (targetStage) => move({ action: 'return-to-stage', targetStage }),
    ship: () => move({ action: 'ship' }),
  }
}
