import * as Tabs from '@radix-ui/react-tabs'
import {
  PLANNING_DOCUMENT_TYPES,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { Fragment, useCallback, useEffect, useState, type ReactElement } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Button, EmptyState, ErrorNotice } from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import type {
  FactoryEpicWorkspaceData,
  FactoryMilestoneTicketsData,
} from '../../runtime/factory-client'
import { CommentThreadsMargin } from './comment-threads-margin'
import { EpicDocsRail } from './epic-docs-rail'
import { EpicWorkspaceHeader } from './epic-workspace-header'
import { MilestoneTicketsPanel } from './milestone-tickets-panel'
import { type DocumentSaveState, PlanningDocEditor } from './planning-doc-editor'

function parseDocParam(rawDoc: string | null): PlanningDocumentType {
  const matched = PLANNING_DOCUMENT_TYPES.find((docType) => docType === rawDoc)
  return matched ?? 'prd'
}

function resolveStageTransitionAction(stage: PlanningSnapshotStage): 'approve-current' | 'ship' {
  return stage === 'planning-complete' ? 'ship' : 'approve-current'
}

type PlanningSnapshotStage = FactoryEpicWorkspaceData['epic']['stage']

function renderWorkspaceStateNotice(
  loading: boolean,
  workspace: FactoryEpicWorkspaceData | undefined,
  errorMessage: string | undefined,
  onRetry: () => void,
): ReactElement | undefined {
  if (loading && workspace === undefined) {
    return (
      <div className="font-[var(--cad-font-mono)] text-[11px] text-[var(--cad-ink-3)]">
        LOADING EPIC WORKSPACE…
      </div>
    )
  }
  if (errorMessage !== undefined && workspace === undefined) {
    return (
      <ErrorNotice
        title="Epic workspace failed to load"
        message={errorMessage}
        action={
          <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        }
      />
    )
  }
  if (workspace === undefined) {
    return (
      <EmptyState
        title="Epic not found"
        description="Select an epic from the Planning Board or All Epics view."
      />
    )
  }
  return undefined
}

function resolveDocsGridSpans(docsRailOpen: boolean): {
  readonly docsColumnSpan: string
  readonly marginColumnSpan: string
  readonly docsToggleLabel: string
} {
  if (docsRailOpen) {
    return {
      docsColumnSpan: 'lg:col-span-6',
      marginColumnSpan: 'lg:col-span-3',
      docsToggleLabel: 'Hide Docs Rail',
    }
  }
  return {
    docsColumnSpan: 'lg:col-span-8',
    marginColumnSpan: 'lg:col-span-4',
    docsToggleLabel: 'Show Docs Rail',
  }
}

function renderActiveDocumentColumn(
  activeDocument: PlanningDocumentSnapshot | undefined,
  props: Omit<Parameters<typeof PlanningDocEditor>[0], 'document'>,
): ReactElement {
  if (activeDocument === undefined) {
    return (
      <EmptyState
        title="Document missing"
        description="This canonical document file is not seeded yet."
      />
    )
  }
  return <PlanningDocEditor document={activeDocument} {...props} />
}

/** @riviere-role ui-page */
export function EpicWorkspacePage(): ReactElement {
  const { slug } = useParams<{ slug: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const { client } = useFactoryRuntime()

  const activeDocType = parseDocParam(searchParams.get('doc'))
  const selectedThreadId = searchParams.get('thread') ?? undefined
  const activeTab = searchParams.get('tab') === 'tickets' ? 'tickets' : 'docs'

  const [workspace, setWorkspace] = useState<FactoryEpicWorkspaceData | undefined>(undefined)
  const [milestones, setMilestones] = useState<FactoryMilestoneTicketsData | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [milestonesLoading, setMilestonesLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)
  const [docsRailOpen, setDocsRailOpen] = useState(true)
  const [saveState, setSaveState] = useState<DocumentSaveState>('saved')
  const [conflictMessage, setConflictMessage] = useState<string | undefined>(undefined)
  const [draftAnchor, setDraftAnchor] = useState<TextPassageAnchor | undefined>(undefined)
  const [actionBusy, setActionBusy] = useState(false)

  const loadWorkspace = useCallback(async () => {
    if (!slug) {
      setErrorMessage('Missing epic slug in route.')
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const loaded = await client.getEpicWorkspace(slug)
      setWorkspace(loaded)
      setErrorMessage(undefined)
      const deliveryDoc = loaded.documents.find((doc) => doc.docType === 'delivery')
      setMilestonesLoading(true)
      const milestoneResult = await client.getMilestoneTickets({
        epicSlug: loaded.epic.slug,
        deliveryMarkdown: deliveryDoc?.markdown ?? '',
        githubMilestone: loaded.epic.githubMilestone,
        githubIssueNumbers: loaded.epic.githubIssueNumbers,
      })
      setMilestones(milestoneResult)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load epic workspace.')
    } finally {
      setLoading(false)
      setMilestonesLoading(false)
    }
  }, [client, slug])

  useEffect(() => {
    void loadWorkspace()
    if (!client.subscribe) {
      return undefined
    }
    return client.subscribe(() => {
      void loadWorkspace()
    })
  }, [client, loadWorkspace])

  function updateSearchParam(key: string, value: string | undefined): void {
    const nextParams = new URLSearchParams(searchParams)
    if (value === undefined) {
      nextParams.delete(key)
    } else {
      nextParams.set(key, value)
    }
    setSearchParams(nextParams)
  }

  function handleSelectDoc(docType: PlanningDocumentType): void {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('doc', docType)
    nextParams.delete('thread')
    setDraftAnchor(undefined)
    setConflictMessage(undefined)
    setSaveState('saved')
    setSearchParams(nextParams)
  }

  const handleSaveMarkdown = useCallback(
    async (markdown: string, expectedRevision: string): Promise<void> => {
      if (!slug) {
        return
      }
      setSaveState('saving')
      try {
        const outcome = await client.writeDocument({
          epicSlug: slug,
          docType: activeDocType,
          markdown,
          expectedRevision,
        })
        if (outcome.status === 'conflict') {
          setSaveState('conflict')
          setConflictMessage(outcome.message)
          return
        }
        setConflictMessage(undefined)
        setSaveState('saved')
        await loadWorkspace()
      } catch (error) {
        setSaveState('conflict')
        setConflictMessage(error instanceof Error ? error.message : 'Failed to save document.')
      }
    },
    [client, slug, activeDocType, loadWorkspace],
  )

  async function runBusyAction(task: () => Promise<void>): Promise<void> {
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
  }

  const emptyOrErrorNotice = renderWorkspaceStateNotice(loading, workspace, errorMessage, () => {
    void loadWorkspace()
  })
  if (emptyOrErrorNotice !== undefined || workspace === undefined) {
    return emptyOrErrorNotice ?? <Fragment />
  }

  const activeDocument: PlanningDocumentSnapshot | undefined = workspace.documents.find(
    (doc) => doc.docType === activeDocType,
  )
  const docInlineThreads = workspace.threads.filter(
    (thread) => thread.docType === activeDocType && thread.anchorState === 'attached',
  )
  const unreadNoticeCount = workspace.agentEdits.filter((notice) => !notice.acknowledged).length
  const { docsColumnSpan, marginColumnSpan, docsToggleLabel } = resolveDocsGridSpans(docsRailOpen)
  const milestoneCountLabel = String(milestones?.milestones.length ?? 0)

  return (
    <div className="space-y-4">
      <EpicWorkspaceHeader
        epic={workspace.epic}
        unreadNoticeCount={unreadNoticeCount}
        actionBusy={actionBusy}
        onTransitionStage={() =>
          runBusyAction(async () => {
            await client.transitionEpicStage({
              epicSlug: workspace.epic.slug,
              action: resolveStageTransitionAction(workspace.epic.stage),
            })
          })
        }
      />

      <Tabs.Root
        value={activeTab}
        onValueChange={(nextTab) => {
          updateSearchParam('tab', nextTab === 'tickets' ? 'tickets' : undefined)
        }}
        className="space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs.List
            aria-label="Workspace sections"
            className="inline-flex items-center gap-1 rounded-cad border border-[var(--cad-line)] bg-white/80 p-1"
          >
            <Tabs.Trigger
              value="docs"
              className="cursor-pointer rounded-cad px-3 py-1 font-[var(--cad-font-mono)] text-[11px] font-semibold text-[var(--cad-ink-2)] data-[state=active]:bg-[var(--cad-navy)] data-[state=active]:text-white"
            >
              Planning Docs (6)
            </Tabs.Trigger>
            <Tabs.Trigger
              value="tickets"
              className="cursor-pointer rounded-cad px-3 py-1 font-[var(--cad-font-mono)] text-[11px] font-semibold text-[var(--cad-ink-2)] data-[state=active]:bg-[var(--cad-navy)] data-[state=active]:text-white"
            >
              Milestone Tickets ({milestoneCountLabel})
            </Tabs.Trigger>
          </Tabs.List>

          {activeTab === 'docs' ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setDocsRailOpen((open) => !open)
              }}
            >
              {docsToggleLabel}
            </Button>
          ) : (
            <Fragment />
          )}
        </div>

        <Tabs.Content value="docs" className="space-y-3 outline-none">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {docsRailOpen ? (
              <EpicDocsRail
                documents={workspace.documents}
                threads={workspace.threads}
                activeDocType={activeDocType}
                onSelectDoc={handleSelectDoc}
              />
            ) : (
              <Fragment />
            )}

            <div className={docsColumnSpan}>
              {renderActiveDocumentColumn(activeDocument, {
                inlineThreads: docInlineThreads,
                selectedThreadId,
                saveState,
                conflictMessage,
                onMarkDirty: () => {
                  setSaveState('dirty')
                },
                onSaveMarkdown: handleSaveMarkdown,
                onReloadLatest: async () => {
                  setConflictMessage(undefined)
                  setSaveState('saved')
                  await loadWorkspace()
                },
                onStartCommentThread: (anchor) => {
                  setDraftAnchor(anchor)
                },
                onSelectThread: (threadId) => {
                  updateSearchParam('thread', threadId)
                },
              })}
            </div>

            <div className={marginColumnSpan}>
              <CommentThreadsMargin
                docType={activeDocType}
                threads={workspace.threads}
                agentEdits={workspace.agentEdits}
                selectedThreadId={selectedThreadId}
                draftAnchor={draftAnchor}
                busy={actionBusy}
                onSelectThread={(threadId) => {
                  updateSearchParam('thread', threadId)
                }}
                onCreateThread={(body) =>
                  runBusyAction(async () => {
                    if (draftAnchor === undefined) {
                      return
                    }
                    const created = await client.createCommentThread({
                      epicSlug: workspace.epic.slug,
                      docType: activeDocType,
                      anchor: draftAnchor,
                      body,
                    })
                    setDraftAnchor(undefined)
                    updateSearchParam('thread', created.id)
                  })
                }
                onCancelDraftThread={() => {
                  setDraftAnchor(undefined)
                }}
                onReplyThread={(threadId, body) =>
                  runBusyAction(() =>
                    client
                      .replyToCommentThread({
                        epicSlug: workspace.epic.slug,
                        threadId,
                        body,
                      })
                      .then(() => undefined),
                  )
                }
                onResolveThread={(threadId) =>
                  runBusyAction(() =>
                    client
                      .resolveCommentThread({
                        epicSlug: workspace.epic.slug,
                        threadId,
                      })
                      .then(() => undefined),
                  )
                }
                onReopenThread={(threadId) =>
                  runBusyAction(() =>
                    client
                      .reopenCommentThread({
                        epicSlug: workspace.epic.slug,
                        threadId,
                      })
                      .then(() => undefined),
                  )
                }
                onAcknowledgeEdit={(noticeId) =>
                  runBusyAction(() =>
                    client
                      .acknowledgeAgentEdit({
                        epicSlug: workspace.epic.slug,
                        noticeId,
                      })
                      .then(() => undefined),
                  )
                }
              />
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="tickets" className="outline-none">
          <MilestoneTicketsPanel data={milestones} loading={milestonesLoading} />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  )
}
