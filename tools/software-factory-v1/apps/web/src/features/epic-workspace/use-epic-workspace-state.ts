import type { PlanningDocumentType } from '@software-factory/planning-published-language'
import { useCallback, useEffect, useState } from 'react'
import type {
  FactoryEpicWorkspaceData,
  FactoryMilestoneTicketsData,
} from '../../runtime/factory-client'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { isEpicNotFoundError } from '../../runtime/epic-not-found'
import type { EpicSwitcherItem } from './epic-workspace-header'
import type { DocumentSaveState } from './planning-doc-editor'
import {
  describeEpicWorkspaceReadFailure,
  readEpicWorkspaceWithRetries,
} from './read-epic-workspace-with-retries'

/** @riviere-role ui-state-hook */
export interface UseEpicWorkspaceResult {
  readonly workspace: FactoryEpicWorkspaceData | undefined
  readonly switcherEpics: readonly EpicSwitcherItem[]
  readonly milestones: FactoryMilestoneTicketsData | undefined
  readonly loading: boolean
  readonly milestonesLoading: boolean
  readonly errorMessage: string | undefined
  readonly saveState: DocumentSaveState
  readonly conflictMessage: string | undefined
  readonly actionBusy: boolean
  readonly loadWorkspace: () => Promise<void>
  readonly markDirty: () => void
  readonly resetDocumentFeedback: () => void
  readonly handleSaveMarkdown: (
    markdown: string,
    expectedRevision: string,
    docType: PlanningDocumentType,
  ) => Promise<boolean>
  readonly runBusyAction: (task: () => Promise<void>) => Promise<void>
}

/** @riviere-role ui-state-hook */
export function useEpicWorkspaceState(slug: string | undefined): UseEpicWorkspaceResult {
  const { client, refreshTick } = useFactoryRuntime()
  const [workspace, setWorkspace] = useState<FactoryEpicWorkspaceData | undefined>(undefined)
  const [switcherEpics, setSwitcherEpics] = useState<readonly EpicSwitcherItem[]>([])
  const [milestones, setMilestones] = useState<FactoryMilestoneTicketsData | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [milestonesLoading, setMilestonesLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)
  const [saveState, setSaveState] = useState<DocumentSaveState>('saved')
  const [conflictMessage, setConflictMessage] = useState<string | undefined>(undefined)
  const [actionBusy, setActionBusy] = useState(false)

  const loadWorkspace = useCallback(async () => {
    if (!slug) {
      setErrorMessage('Missing epic slug in route.')
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [loaded, allEpics, shipped] = await readEpicWorkspaceWithRetries(() =>
        Promise.all([
          client.getEpicWorkspace(slug),
          client.getAllEpicsBoard(),
          client.getShippedArchive(),
        ]),
      )
      setWorkspace(loaded)
      setSwitcherEpics([
        ...allEpics.planning,
        ...allEpics.backlog,
        ...allEpics.inProgress,
        ...shipped.epics,
      ])
      setErrorMessage(undefined)
      const deliveryDoc = loaded.documents.find((doc) => doc.docType === 'delivery')
      setMilestonesLoading(true)
      const milestoneResult = await client.getMilestoneTickets({
        epicSlug: loaded.epic.slug,
        ...(deliveryDoc === undefined ? {} : { deliveryMarkdown: deliveryDoc.markdown }),
        githubMilestone: loaded.epic.githubMilestone,
        githubIssueNumbers: loaded.epic.githubIssueNumbers,
      })
      setMilestones(milestoneResult)
    } catch (error) {
      if (isEpicNotFoundError(error)) {
        setWorkspace(undefined)
        setMilestones(undefined)
        setErrorMessage(undefined)
        return
      }
      setErrorMessage(describeEpicWorkspaceReadFailure(error))
    } finally {
      setLoading(false)
      setMilestonesLoading(false)
    }
  }, [client, slug])

  useEffect(() => {
    void loadWorkspace()
  }, [loadWorkspace, refreshTick])

  const resetDocumentFeedback = useCallback(() => {
    setConflictMessage(undefined)
    setSaveState('saved')
  }, [])

  const markDirty = useCallback(() => {
    setSaveState('dirty')
  }, [])

  const handleSaveMarkdown = useCallback(
    async (
      markdown: string,
      expectedRevision: string,
      docType: PlanningDocumentType,
    ): Promise<boolean> => {
      if (!slug) {
        return false
      }
      setSaveState('saving')
      try {
        const outcome = await client.writeDocument({
          epicSlug: slug,
          docType,
          markdown,
          expectedRevision,
        })
        if (outcome.status === 'conflict') {
          setSaveState('conflict')
          setConflictMessage(outcome.message)
          return false
        }
        setConflictMessage(undefined)
        setSaveState('saved')
        await loadWorkspace()
        return true
      } catch (error) {
        setSaveState('conflict')
        setConflictMessage(error instanceof Error ? error.message : 'Failed to save document.')
        return false
      }
    },
    [client, slug, loadWorkspace],
  )

  const runBusyAction = useCallback(
    async (task: () => Promise<void>): Promise<void> => {
      if (actionBusy) {
        return
      }
      setActionBusy(true)
      try {
        await task()
        await loadWorkspace()
      } finally {
        setActionBusy(false)
      }
    },
    [actionBusy, loadWorkspace],
  )

  return {
    workspace,
    switcherEpics,
    milestones,
    loading,
    milestonesLoading,
    errorMessage,
    saveState,
    conflictMessage,
    actionBusy,
    loadWorkspace,
    markDirty,
    resetDocumentFeedback,
    handleSaveMarkdown,
    runBusyAction,
  }
}
