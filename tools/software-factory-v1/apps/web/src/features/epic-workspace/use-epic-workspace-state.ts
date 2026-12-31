import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  FactoryEpicWorkspaceData,
  FactoryMilestoneTicketsData,
  FactoryWriteDocumentPayload,
} from '../../runtime/factory-client'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { isEpicNotFoundError } from '../../runtime/epic-not-found'
import type { EpicSwitcherItem } from './epic-workspace-header'
import type { DocumentSaveState } from './planning-doc-editor'
import {
  describeEpicWorkspaceReadFailure,
  readEpicWorkspaceWithRetries,
} from './read-epic-workspace-with-retries'

const SAVED_BY_SOMEBODY_ELSE =
  'Somebody else saved this document while you were editing it. Copy your draft, then reload the latest version.'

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
  readonly handleSaveMarkdown: (payload: FactoryWriteDocumentPayload) => Promise<string | undefined>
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

  const shownSlugRef = useRef(slug)
  shownSlugRef.current = slug
  const startedLoadsRef = useRef(0)
  const shownLoadRef = useRef(0)

  const loadWorkspace = useCallback(async () => {
    if (!slug) {
      setErrorMessage('Missing epic slug in route.')
      setLoading(false)
      return
    }
    startedLoadsRef.current += 1
    const thisLoad = startedLoadsRef.current
    setLoading(true)
    try {
      const [loaded, allEpics, shipped] = await readEpicWorkspaceWithRetries(() =>
        Promise.all([
          client.getEpicWorkspace(slug),
          client.getAllEpicsBoard(),
          client.getShippedArchive(),
        ]),
      )
      if (thisLoad < shownLoadRef.current || slug !== shownSlugRef.current) {
        return
      }
      shownLoadRef.current = thisLoad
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
    async (payload: FactoryWriteDocumentPayload): Promise<string | undefined> => {
      setSaveState('saving')
      try {
        const outcome = await client.writeDocument(payload)
        if (outcome.status === 'conflict') {
          setSaveState('conflict')
          setConflictMessage(SAVED_BY_SOMEBODY_ELSE)
          return undefined
        }
        setConflictMessage(undefined)
        setSaveState((current) => (current === 'saving' ? 'saved' : current))
        if (payload.epicSlug === shownSlugRef.current) {
          void loadWorkspace()
        }
        return outcome.document.revision
      } catch (error) {
        setSaveState('conflict')
        setConflictMessage(error instanceof Error ? error.message : 'Failed to save document.')
        return undefined
      }
    },
    [client, loadWorkspace],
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
