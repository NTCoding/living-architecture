import * as Tabs from '@radix-ui/react-tabs'
import {
  PLANNING_DOCUMENT_TYPES,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Fragment, useState, type ReactElement } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button, EmptyState, ErrorNotice } from '../../design-system/primitives'
import type { FactoryEpicWorkspaceData } from '../../runtime/factory-client'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { CommentThreadsMargin } from './comment-threads-margin'
import { EpicDocsRail } from './epic-docs-rail'
import { EpicWorkspaceHeader } from './epic-workspace-header'
import { MilestoneTicketsPanel } from './milestone-tickets-panel'
import { PlanningDocEditor } from './planning-doc-editor'
import { useEpicWorkspaceState } from './use-epic-workspace-state'

function parseDocParam(rawDoc: string | null): PlanningDocumentType {
  const matched = PLANNING_DOCUMENT_TYPES.find((docType) => docType === rawDoc)
  return matched ?? 'prd'
}

type PlanningSnapshotStage = FactoryEpicWorkspaceData['epic']['stage']

function resolveStageTransitionAction(stage: PlanningSnapshotStage): 'approve-current' | 'ship' {
  return stage === 'planning-complete' ? 'ship' : 'approve-current'
}

function WorkspaceExpandButton({
  ariaLabel,
  title,
  direction,
  onClick,
}: Readonly<{
  readonly ariaLabel: string
  readonly title: string
  readonly direction: 'left' | 'right'
  readonly onClick: () => void
}>): ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      title={title}
      className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue)]"
    >
      {direction === 'right' ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
    </button>
  )
}

function renderWorkspaceStateNotice(
  loading: boolean,
  workspace: FactoryEpicWorkspaceData | undefined,
  errorMessage: string | undefined,
  onRetry: () => void,
): ReactElement | undefined {
  if (loading && workspace === undefined) {
    return (
      <div className="font-mono text-[11px] text-[var(--cad-ink-3)]">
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

function renderActiveDocumentColumn(
  activeDocument: PlanningDocumentSnapshot | undefined,
  props: Omit<Parameters<typeof PlanningDocEditor>[0], 'document'>,
): ReactElement {
  if (activeDocument === undefined) {
    return (
      <EmptyState
        title="Document missing"
        description="This planning document file is not seeded yet."
      />
    )
  }
  return <PlanningDocEditor document={activeDocument} {...props} />
}

/** @riviere-role ui-page */
export function EpicWorkspacePage(): ReactElement {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { client } = useFactoryRuntime()

  const activeDocType = parseDocParam(searchParams.get('doc'))
  const selectedThreadId = searchParams.get('thread') ?? undefined
  const activeTab = searchParams.get('tab') === 'tickets' ? 'tickets' : 'docs'

  const [docsRailOpen, setDocsRailOpen] = useState(true)
  const [threadsPanelOpen, setThreadsPanelOpen] = useState(true)
  const [draftAnchor, setDraftAnchor] = useState<TextPassageAnchor | undefined>(undefined)

  const state = useEpicWorkspaceState(slug, activeDocType)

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
    state.resetDocumentFeedback()
    setSearchParams(nextParams)
  }

  function handleSwitchEpic(nextSlug: string): void {
    if (nextSlug === slug) {
      return
    }
    setDraftAnchor(undefined)
    state.resetDocumentFeedback()
    void navigate(`/epics/${encodeURIComponent(nextSlug)}`)
  }

  const emptyOrErrorNotice = renderWorkspaceStateNotice(
    state.loading,
    state.workspace,
    state.errorMessage,
    () => {
      void state.loadWorkspace()
    },
  )
  if (emptyOrErrorNotice !== undefined || state.workspace === undefined) {
    return emptyOrErrorNotice ?? <Fragment />
  }

  const workspace = state.workspace
  const activeDocument = workspace.documents.find((doc) => doc.docType === activeDocType)
  const docInlineThreads = workspace.threads.filter(
    (thread) => thread.docType === activeDocType && thread.anchorState === 'attached',
  )
  const milestoneCountLabel = String(state.milestones?.milestones.length ?? 0)

  return (
    <div className="space-y-3.5">
      <EpicWorkspaceHeader
        epic={workspace.epic}
        epics={state.switcherEpics}
        actionBusy={state.actionBusy}
        onSwitchEpic={handleSwitchEpic}
        onTransitionStage={() =>
          state.runBusyAction(async () => {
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
        className="space-y-3.5"
      >
        <Tabs.List
          aria-label="Workspace sections"
          className="flex gap-5 border-b border-[var(--cad-line)]"
        >
          <Tabs.Trigger
            value="docs"
            className="cursor-pointer border-b-2 border-transparent px-0.5 pt-1.5 pb-2 font-mono text-[11.5px] font-semibold text-[var(--cad-ink-2)] data-[state=active]:border-[var(--cad-blue)] data-[state=active]:text-[var(--cad-blue)]"
          >
            PLANNING DOCS (6)
          </Tabs.Trigger>
          <Tabs.Trigger
            value="tickets"
            className="cursor-pointer border-b-2 border-transparent px-0.5 pt-1.5 pb-2 font-mono text-[11.5px] font-semibold text-[var(--cad-ink-2)] data-[state=active]:border-[var(--cad-blue)] data-[state=active]:text-[var(--cad-blue)]"
          >
            MILESTONE TICKETS ({milestoneCountLabel})
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="docs" className="outline-none">
          <div className="flex items-start gap-3">
            {docsRailOpen ? (
              <EpicDocsRail
                documents={workspace.documents}
                threads={workspace.threads}
                activeDocType={activeDocType}
                onSelectDoc={handleSelectDoc}
                onCollapse={() => {
                  setDocsRailOpen(false)
                }}
              />
            ) : (
              <WorkspaceExpandButton
                ariaLabel="Expand docs rail"
                title="Show docs"
                direction="right"
                onClick={() => {
                  setDocsRailOpen(true)
                }}
              />
            )}

            <div className="min-w-0 flex-1">
              {renderActiveDocumentColumn(activeDocument, {
                inlineThreads: docInlineThreads,
                agentEdits: workspace.agentEdits,
                selectedThreadId,
                saveState: state.saveState,
                conflictMessage: state.conflictMessage,
                expanded: !threadsPanelOpen,
                busy: state.actionBusy,
                onMarkDirty: state.markDirty,
                onSaveMarkdown: state.handleSaveMarkdown,
                onReloadLatest: async () => {
                  state.resetDocumentFeedback()
                  await state.loadWorkspace()
                },
                onStartCommentThread: (anchor) => {
                  setThreadsPanelOpen(true)
                  setDraftAnchor(anchor)
                },
                onSelectThread: (threadId) => {
                  setThreadsPanelOpen(true)
                  updateSearchParam('thread', threadId)
                },
                onAcknowledgeEdit: (noticeId) =>
                  state.runBusyAction(() =>
                    client
                      .acknowledgeAgentEdit({
                        epicSlug: workspace.epic.slug,
                        noticeId,
                      })
                      .then(() => undefined),
                  ),
              })}
            </div>

            {threadsPanelOpen ? (
              <CommentThreadsMargin
                docType={activeDocType}
                threads={workspace.threads}
                selectedThreadId={selectedThreadId}
                draftAnchor={draftAnchor}
                busy={state.actionBusy}
                onSelectThread={(threadId) => {
                  updateSearchParam('thread', threadId)
                }}
                onCreateThread={(body) =>
                  state.runBusyAction(async () => {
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
                  state.runBusyAction(() =>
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
                  state.runBusyAction(() =>
                    client
                      .resolveCommentThread({
                        epicSlug: workspace.epic.slug,
                        threadId,
                      })
                      .then(() => undefined),
                  )
                }
                onReopenThread={(threadId) =>
                  state.runBusyAction(() =>
                    client
                      .reopenCommentThread({
                        epicSlug: workspace.epic.slug,
                        threadId,
                      })
                      .then(() => undefined),
                  )
                }
                onCollapse={() => {
                  setThreadsPanelOpen(false)
                }}
              />
            ) : (
              <WorkspaceExpandButton
                ariaLabel="Expand threads panel"
                title="Show threads"
                direction="left"
                onClick={() => {
                  setThreadsPanelOpen(true)
                }}
              />
            )}
          </div>
        </Tabs.Content>

        <Tabs.Content value="tickets" className="outline-none">
          <MilestoneTicketsPanel data={state.milestones} loading={state.milestonesLoading} />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  )
}
