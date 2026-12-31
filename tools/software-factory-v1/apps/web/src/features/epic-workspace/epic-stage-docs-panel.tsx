import type {
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  PlanningStage,
  PlanningStageRailRow,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react'
import { CrystallisingSheet } from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useRuntimeReport } from '../../runtime/use-runtime-report'
import type {
  FactoryEpicWorkspaceData,
  FactoryMilestoneTicketsData,
} from '../../runtime/factory-client'
import { CommentThreadsMargin } from './comment-threads-margin'
import { absentAgentIn } from './absent-agent'
import { AbsentAgentNotice } from './absent-agent-notice'
import { resolveCrystallisingDraft } from './crystallising-draft'
import { resolveAnsweredProposals } from './answered-proposals'
import { EpicCompletionSummary } from './epic-completion-summary'
import { EpicStageRail } from './epic-stage-rail'
import { StageGateBar } from './stage-gate-bar'
import { StageQuestionnaire } from './stage-questionnaire'
import { renderActiveDocumentColumn } from './render-active-document-column'
import type { DocumentSaveState } from './planning-doc-editor'
import { resolveQuestionnaireView } from './questionnaire-view'
import { IssueCreationNotice } from './issue-creation-notice'
import { MilestoneTicketsPanel } from './milestone-tickets-panel'
import { PlanOnGitHubOption } from './plan-on-github-option'
import { marginFitsRow } from './margin-seat'
import { arePlateMeasurementsEqual, revealInWorkspaceSeat } from './passage-alignment'
import { resolveDocumentDiscussion } from './document-discussion'
import { resolveDocumentSyncState } from './document-sync-state'
import { PanelEdgeTab } from './panel-edge-tab'
import { RefusedActionNotice } from './refused-action-notice'
import type { SavePlanningDraft } from './use-planning-draft'
import { useRefusableAction } from './use-refusable-action'
import { useElementWidth } from './use-element-width'
import { useStageMoves } from './use-stage-moves'

const TICKET_CREATION_STAGE: PlanningStage = 'task-creation'

/** @riviere-role ui-component */
export interface EpicStageDocsPanelProps {
  readonly workspace: FactoryEpicWorkspaceData
  readonly selectedRailRow: PlanningStageRailRow | undefined
  readonly activeDocType: PlanningDocumentType
  readonly activeDocument: PlanningDocumentSnapshot | undefined
  readonly selectedThreadId: string | undefined
  readonly milestones: FactoryMilestoneTicketsData | undefined
  readonly milestonesLoading: boolean
  readonly saveState: DocumentSaveState
  readonly conflictMessage: string | undefined
  readonly busy: boolean
  readonly onSelectStage: (stage: PlanningStage) => void
  readonly onSelectThread: (threadId: string) => void
  readonly onMarkDirty: () => void
  readonly onSaveMarkdown: SavePlanningDraft
  readonly resetDocumentFeedback: () => void
  readonly reloadWorkspace: () => Promise<void>
  readonly runBusyAction: (task: () => Promise<void>) => Promise<void>
  readonly onEpicMoved: () => void
}

/** @riviere-role ui-component */
export function EpicStageDocsPanel({
  workspace,
  selectedRailRow,
  activeDocType,
  activeDocument,
  selectedThreadId,
  milestones,
  milestonesLoading,
  saveState,
  conflictMessage,
  busy,
  onSelectStage,
  onSelectThread,
  onMarkDirty,
  onSaveMarkdown,
  resetDocumentFeedback,
  reloadWorkspace,
  runBusyAction,
  onEpicMoved,
}: Readonly<EpicStageDocsPanelProps>): ReactElement {
  const { client } = useFactoryRuntime()
  const absentAgent = absentAgentIn(useRuntimeReport())
  const [railOpen, setRailOpen] = useState(true)
  const [threadsOpen, setThreadsOpen] = useState(true)
  const [showResolved, setShowResolved] = useState(false)
  const [draftAnchor, setDraftAnchor] = useState<TextPassageAnchor | undefined>(undefined)
  const { refusal: actionRefusal, attempt } = useRefusableAction(runBusyAction)
  const [hasUnnotifiedEdits, setHasUnnotifiedEdits] = useState(false)
  const [passageTops, setPassageTops] = useState<Readonly<Record<string, number>>>({})
  const [rowElement, setRowElement] = useState<HTMLDivElement | null>(null)
  const rowWidth = useElementWidth(rowElement)
  const epicSlug = workspace.epic.slug
  const shipped = workspace.epic.archiveState === 'shipped'
  const moves = useStageMoves({
    epicSlug,
    row: selectedRailRow,
    runBusyAction,
    onMoved: onEpicMoved,
  })
  const discussion = useMemo(
    () =>
      resolveDocumentDiscussion({
        threads: workspace.threads,
        docType: activeDocType,
        showResolved,
      }),
    [workspace.threads, activeDocType, showResolved],
  )
  const openCommentCount = discussion.openCount
  const questionnaire = resolveQuestionnaireView({
    questions: workspace.questions,
    selectedRailRow,
  })
  const crystallisingDraft =
    questionnaire === undefined
      ? resolveCrystallisingDraft({ row: selectedRailRow, activeDocument })
      : undefined
  const syncState = resolveDocumentSyncState({
    hasUnnotifiedEdits,
    workspace,
    selectedRailRow,
  })
  const stageLabel =
    selectedRailRow === undefined
      ? activeDocType.toUpperCase()
      : `Stage ${String(selectedRailRow.ordinal).padStart(2, '0')} · ${selectedRailRow.label}`

  useEffect(() => {
    setHasUnnotifiedEdits(false)
  }, [epicSlug, activeDocType])

  useEffect(() => {
    if (!marginFitsRow(rowWidth)) {
      setThreadsOpen(false)
    }
  }, [rowWidth])

  function handleStartCommentThread(anchor: TextPassageAnchor): void {
    setThreadsOpen(true)
    setDraftAnchor(anchor)
  }

  const handlePassageTopsChange = useCallback((tops: Readonly<Record<string, number>>): void => {
    setPassageTops((previous) => (arePlateMeasurementsEqual(previous, tops) ? previous : tops))
  }, [])

  function handleSelectThread(threadId: string): void {
    setThreadsOpen(true)
    const clicked = discussion.documentThreads.find((thread) => thread.id === threadId)
    if (clicked?.status === 'resolved') {
      setShowResolved(true)
    }
    onSelectThread(threadId)
  }

  function handleRevealPassage(threadId: string): void {
    onSelectThread(threadId)
    const passage = rowElement?.querySelector(`[data-thread-ids~="${threadId}"]`)
    if (passage instanceof HTMLElement) {
      revealInWorkspaceSeat(passage)
    }
  }

  function handleMarkDirty(): void {
    setHasUnnotifiedEdits(true)
    onMarkDirty()
  }

  async function handleNotifyAgent(): Promise<void> {
    if (selectedRailRow === undefined) {
      setHasUnnotifiedEdits(false)
      return
    }
    if (busy) {
      return
    }
    const notified = await attempt(async () => {
      await client.notifyAgent({ epicSlug, stage: selectedRailRow.stage })
    })
    setHasUnnotifiedEdits(!notified)
  }

  async function handleCreateThread(body: string): Promise<boolean> {
    return attempt(async () => {
      if (draftAnchor === undefined) {
        return
      }
      const created = await client.createCommentThread({
        epicSlug,
        docType: activeDocType,
        anchor: draftAnchor,
        body,
      })
      setDraftAnchor(undefined)
      onSelectThread(created.id)
    })
  }

  function renderStageBody(): ReactElement {
    if (selectedRailRow?.ordinal === workspace.stageRail.length) {
      return (
        <EpicCompletionSummary
          epicSlug={epicSlug}
          shipped={shipped}
          busy={busy}
          onShip={() => {
            void moves.ship()
          }}
          planOnGitHub={<PlanOnGitHubOption epicSlug={epicSlug} />}
        />
      )
    }
    if (selectedRailRow?.stage === TICKET_CREATION_STAGE) {
      return (
        <>
          <IssueCreationNotice
            row={selectedRailRow}
            data={milestones}
            threads={workspace.threads}
            absentAgent={absentAgent}
          />
          <MilestoneTicketsPanel data={milestones} loading={milestonesLoading} />
        </>
      )
    }
    if (questionnaire !== undefined) {
      return (
        <StageQuestionnaire
          epicSlug={epicSlug}
          questionnaire={questionnaire}
          busy={busy}
          reloadWorkspace={reloadWorkspace}
          runBusyAction={runBusyAction}
        />
      )
    }
    if (crystallisingDraft !== undefined && absentAgent !== undefined) {
      return (
        <AbsentAgentNotice absentAgent={absentAgent} waitingWork={crystallisingDraft.waitingWork} />
      )
    }
    if (crystallisingDraft !== undefined) {
      return (
        <CrystallisingSheet
          heading={crystallisingDraft.heading}
          subLabel={crystallisingDraft.subLabel}
          signalLabel={crystallisingDraft.signalLabel}
          sectionTitles={crystallisingDraft.sectionTitles}
          message={crystallisingDraft.message}
          busy
        />
      )
    }
    return renderActiveDocumentColumn(activeDocument, {
      stageLabel,
      syncState,
      inlineThreads: discussion.passageThreads,
      agentEdits: workspace.agentEdits,
      selectedThreadId,
      saveState,
      conflictMessage,
      expanded: !threadsOpen,
      onNotifyAgent: handleNotifyAgent,
      onPassageTopsChange: handlePassageTopsChange,
      onRevisionShown: moves.onRevisionShown,
      onMarkDirty: handleMarkDirty,
      onSaveMarkdown,
      onReloadLatest: async () => {
        resetDocumentFeedback()
        await reloadWorkspace()
      },
      onStartCommentThread: handleStartCommentThread,
      onSelectThread: handleSelectThread,
      onAcknowledgeEdit: async (noticeId) => {
        await client.acknowledgeAgentEdit({ epicSlug, noticeId })
      },
    })
  }

  function runThreadAction(
    action: (threadId: string) => Promise<unknown>,
  ): (threadId: string) => Promise<void> {
    return async (threadId) => {
      await attempt(async () => {
        await action(threadId)
      })
    }
  }

  async function markThreadRead(threadId: string): Promise<void> {
    try {
      await runBusyAction(async () => {
        await client.markCommentThreadRead({ epicSlug, threadId })
      })
    } catch (error) {
      console.info('The comment stays unread.', threadId, error)
    }
  }

  function renderCommentMargin(): ReactElement {
    if (selectedRailRow?.documentType === undefined) {
      return <div aria-hidden="true" className="cad-comment-margin-column" />
    }
    if (!threadsOpen) {
      return (
        <PanelEdgeTab
          panelLabel="Comments"
          onClick={() => {
            setThreadsOpen(true)
          }}
        />
      )
    }
    return (
      <CommentThreadsMargin
        docType={activeDocType}
        threads={workspace.threads}
        selectedThreadId={selectedThreadId}
        draftAnchor={draftAnchor}
        passageTops={passageTops}
        busy={busy}
        showResolved={showResolved}
        onShowResolvedChange={setShowResolved}
        onSelectThread={onSelectThread}
        onRevealPassage={handleRevealPassage}
        onCreateThread={handleCreateThread}
        onCancelDraftThread={() => {
          setDraftAnchor(undefined)
        }}
        onReplyThread={async (threadId, body) =>
          attempt(async () => {
            await client.replyToCommentThread({ epicSlug, threadId, body })
            for (const notice of resolveAnsweredProposals({
              agentEdits: workspace.agentEdits,
              threads: workspace.threads,
              threadId,
            })) {
              await client.acknowledgeAgentEdit({ epicSlug, noticeId: notice.id })
            }
          })
        }
        onMarkThreadRead={markThreadRead}
        onResolveThread={runThreadAction((threadId) =>
          client.resolveCommentThread({ epicSlug, threadId }),
        )}
        onReopenThread={runThreadAction((threadId) =>
          client.reopenCommentThread({ epicSlug, threadId }),
        )}
        onCollapse={() => {
          setThreadsOpen(false)
        }}
      />
    )
  }

  return (
    <div
      ref={setRowElement}
      data-workspace-row=""
      data-margin-open={threadsOpen ? 'true' : 'false'}
      className="cad-workspace-row grid gap-3"
    >
      <div className="col-start-1 self-start">
        {railOpen ? (
          <EpicStageRail
            rows={workspace.stageRail}
            threads={workspace.threads}
            selectedStage={selectedRailRow?.stage}
            onSelectStage={onSelectStage}
            onCollapse={() => {
              setRailOpen(false)
            }}
          />
        ) : (
          <PanelEdgeTab
            panelLabel="Stages"
            onClick={() => {
              setRailOpen(true)
            }}
          />
        )}
      </div>

      <div className="col-start-3 flex min-w-0 flex-col gap-2">
        {selectedRailRow === undefined ? null : (
          <div className="cad-gate-bar-seat">
            <StageGateBar
              row={selectedRailRow}
              stageCount={workspace.stageRail.length}
              openCommentCount={openCommentCount}
              busy={busy}
              saveState={saveState}
              errorMessage={moves.refusal}
              shipped={shipped}
              onApprove={() => {
                void moves.approve()
              }}
              onReturn={() => {
                void moves.returnTo(selectedRailRow.stage)
              }}
            />
          </div>
        )}
        <RefusedActionNotice refusal={actionRefusal} />
        {renderStageBody()}
      </div>

      <div className="col-start-4">{renderCommentMargin()}</div>
    </div>
  )
}
