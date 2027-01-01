import {
  PLANNING_DOCUMENT_TYPES,
  PLANNING_STAGES,
  type PlanningDocumentType,
  type PlanningStage,
  type PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import type { ReactElement } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  EmptyState,
  LoadingState,
  Page,
  RetryNotice,
  StatusSignal,
} from '../../design-system/primitives'
import type { FactoryEpicWorkspaceData } from '../../runtime/factory-client'
import { EpicStageDocsPanel } from './epic-stage-docs-panel'
import { EpicSwitcher } from './epic-switcher'
import { useEpicWorkspaceState } from './use-epic-workspace-state'

function parseDocParam(rawDoc: string | null): PlanningDocumentType | undefined {
  return PLANNING_DOCUMENT_TYPES.find((docType) => docType === rawDoc)
}

function parseStageParam(rawStage: string | null): PlanningStage | undefined {
  return PLANNING_STAGES.find((stage) => stage === rawStage)
}

function resolveSelectedRow(
  workspace: FactoryEpicWorkspaceData,
  stageParam: PlanningStage | undefined,
  docParam: string | null,
): PlanningStageRailRow | undefined {
  if (stageParam !== undefined) {
    return workspace.stageRail.find((row) => row.stage === stageParam)
  }
  const currentStageRow = workspace.stageRail.find((row) => row.stage === workspace.epic.stage)
  if (docParam === null) {
    return currentStageRow
  }
  return workspace.stageRail.find((row) => row.documentType === docParam) ?? currentStageRow
}

function MissingWorkspace({
  loading,
  errorMessage,
  onRetry,
}: Readonly<{
  readonly loading: boolean
  readonly errorMessage: string | undefined
  readonly onRetry: () => void
}>): ReactElement {
  if (loading) {
    return <LoadingState label="Loading the epic" />
  }
  return errorMessage === undefined ? (
    <EmptyState
      title="There is no epic at this address"
      description="Open an epic from the page All epics."
    />
  ) : (
    <RetryNotice title="The epic did not load" message={errorMessage} onRetry={onRetry} />
  )
}

/** @riviere-role ui-page */
export function EpicWorkspacePage(): ReactElement {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const docParam = searchParams.get('doc')
  const stageParam = parseStageParam(searchParams.get('stage'))
  const selectedThreadId = searchParams.get('thread') ?? undefined

  const state = useEpicWorkspaceState(slug)

  function updateSearchParam(key: string, value: string | undefined): void {
    const nextParams = new URLSearchParams(searchParams)
    if (value === undefined) {
      nextParams.delete(key)
    } else {
      nextParams.set(key, value)
    }
    setSearchParams(nextParams)
  }

  function handleSelectStage(stage: PlanningStage): void {
    const row = state.workspace?.stageRail.find((candidate) => candidate.stage === stage)
    if (row === undefined) {
      return
    }
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('stage', stage)
    nextParams.delete('thread')
    if (row.documentType !== undefined) {
      nextParams.set('doc', row.documentType)
    }
    state.resetDocumentFeedback()
    setSearchParams(nextParams)
  }

  function handleSwitchEpic(nextSlug: string): void {
    state.resetDocumentFeedback()
    void navigate(`/epics/${encodeURIComponent(nextSlug)}`)
  }

  if (state.workspace === undefined) {
    return (
      <Page title={state.loading || state.errorMessage !== undefined ? 'Epic' : 'Epic not found'}>
        <MissingWorkspace
          loading={state.loading}
          errorMessage={state.errorMessage}
          onRetry={() => {
            void state.loadWorkspace()
          }}
        />
      </Page>
    )
  }

  const workspace = state.workspace
  const selectedRailRow = resolveSelectedRow(workspace, stageParam, docParam)
  const activeDocType: PlanningDocumentType =
    selectedRailRow?.documentType ?? parseDocParam(docParam) ?? 'prd'
  const activeDocument = workspace.documents.find((doc) => doc.docType === activeDocType)

  return (
    <Page
      title={workspace.epic.title}
      status={
        workspace.epic.archiveState === 'shipped' ? (
          <StatusSignal label="Shipped" tone="teal" />
        ) : undefined
      }
      actions={
        <EpicSwitcher
          epic={workspace.epic}
          epics={state.switcherEpics}
          onSwitchEpic={handleSwitchEpic}
        />
      }
    >
      <EpicStageDocsPanel
        workspace={workspace}
        selectedRailRow={selectedRailRow}
        activeDocType={activeDocType}
        activeDocument={activeDocument}
        selectedThreadId={selectedThreadId}
        milestones={state.milestones}
        milestonesLoading={state.milestonesLoading}
        saveState={state.saveState}
        conflictMessage={state.conflictMessage}
        busy={state.actionBusy}
        onSelectStage={handleSelectStage}
        onSelectThread={(threadId) => {
          updateSearchParam('thread', threadId)
        }}
        onMarkDirty={state.markDirty}
        onSaveMarkdown={(markdown, expectedRevision) =>
          state.handleSaveMarkdown({
            epicSlug: workspace.epic.slug,
            docType: activeDocType,
            markdown,
            expectedRevision,
          })
        }
        resetDocumentFeedback={state.resetDocumentFeedback}
        reloadWorkspace={state.loadWorkspace}
        runBusyAction={state.runBusyAction}
        onEpicMoved={() => {
          setSearchParams(new URLSearchParams())
        }}
      />
    </Page>
  )
}
