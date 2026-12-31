import type { PlanningStageRailRow } from '@software-factory/planning-published-language'
import { useState } from 'react'
import { useFactoryRuntime } from '../../runtime/factory-context'

/** @riviere-role ui-state-hook */
export interface StageApproval {
  readonly refusal: string | undefined
  readonly onRevisionShown: (revision: string) => void
  readonly approve: () => Promise<void>
}

/**
 * @riviere-role ui-state-hook
 * Approves the current stage with the revision of its document that the page shows, so the factory
 * can refuse when the document changed after the person read it.
 */
export function useStageApproval(input: {
  readonly epicSlug: string
  readonly row: PlanningStageRailRow | undefined
  readonly runBusyAction: (task: () => Promise<void>) => Promise<void>
}): StageApproval {
  const { client } = useFactoryRuntime()
  const [readRevision, setReadRevision] = useState<string | undefined>(undefined)
  const [refusal, setRefusal] = useState<string | undefined>(undefined)

  async function approve(): Promise<void> {
    await input.runBusyAction(async () => {
      try {
        await client.transitionEpicStage({
          epicSlug: input.epicSlug,
          action: 'approve-draft',
          ...(input.row?.documentType === undefined ? {} : { readRevision }),
        })
        setRefusal(undefined)
      } catch (error) {
        setRefusal(error instanceof Error ? error.message : 'Approval refused.')
      }
    })
  }

  return { refusal, onRevisionShown: setReadRevision, approve }
}
