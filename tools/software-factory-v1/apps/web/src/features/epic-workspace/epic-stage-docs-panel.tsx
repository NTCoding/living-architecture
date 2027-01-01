import type {
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  PlanningStage,
  PlanningStageRailRow,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { absentAgentIn } from '../../runtime/absent-agent'
import { useRuntimeReport } from '../../runtime/use-runtime-report'
import type {
  FactoryEpicWorkspaceData,
  FactoryMilestoneTicketsData,
} from '../../runtime/factory-client'
import { CommentThreadsMargin } from './comment-threads-margin'
import { resolveCrystallisingDraft } from './crystallising-draft'
import { resolveAnsweredProposals } from './answered-proposals'
import { EpicCompletionSummary } from './epic-completion-summary'
import { CollapsibleStageRail } from './collapsible-stage-rail'
import { StageGateBar } from './stage-gate-bar'
import { rowForGateBar } from './stage-phase-label'
import { StageQuestionnaire } from './stage-questionnaire'
import { StageWaitingForAgent } from './stage-waiting-for-agent'
import { renderActiveDocumentColumn } from './render-active-document-column'
import type { DocumentSaveState } from './planning-doc-editor'
import { resolveQuestionnaireView } from './questionnaire-view'
import { IssueCreationNotice } from './issue-creation-notice'
import { hasTickets, MilestoneTicketsPanel } from './milestone-tickets-panel'
import { marginFitsRow } from './margin-seat'
import { arePlateMeasurementsEqual, revealInWorkspaceSeat } from './passage-alignment'
import { resolveDocumentDiscussion } from './document-discussion'
import { resolveDocumentSyncState } from './document-sync-state'
import { ClosedCommentsTab } from './closed-comments-tab'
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
  const runtimeReading = useRuntimeReport()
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
  const isLastStage = selectedRailRow?.ordinal === workspace.stageRail.length
  const agentIsAbsent = absentAgentIn(runtimeReading, selectedRailRow?.stage) !== undefined
  const gateRow = isLastStage ? undefined : rowForGateBar(selectedRailRow, agentIsAbsent)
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
    agentIsAbsent,
  })
  useEffect(() => {
    setHasUnnotifiedEdits(false)
    setDraftAnchor(undefined)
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
    if (isLastStage) {
      return (
        <EpicCompletionSummary
          epicSlug={epicSlug}
          openStageCount={
            workspace.stageRail.filter((row) => row.state !== 'complete' && row !== selectedRailRow)
              .length
          }
          tickets={milestones}
          shipped={shipped}
          busy={busy}
          onShip={() => {
            void moves.ship()
          }}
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
            absentAgent={absentAgentIn(runtimeReading, selectedRailRow.stage)}
          />
          <MilestoneTicketsPanel
            data={milestones}
            loading={milestonesLoading}
            canImplement={selectedRailRow.state === 'complete'}
          />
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
    if (crystallisingDraft !== undefined && selectedRailRow !== undefined) {
      return (
        <StageWaitingForAgent
          draft={crystallisingDraft}
          stage={selectedRailRow.stage}
          answersSent={workspace.questions.some(({ stage }) => stage === selectedRailRow.stage)}
          runtimeReading={runtimeReading}
        />
      )
    }
    return renderActiveDocumentColumn(activeDocument, {
      syncState,
      inlineThreads: discussion.passageThreads,
      agentEdits: workspace.agentEdits,
      selectedThreadId,
      draftAnchor,
      stageLabel: selectedRailRow?.label ?? workspace.epic.title,
      epicTitle: workspace.epic.title,
      saveState,
      conflictMessage,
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
      await client.markCommentThreadRead({ epicSlug, threadId })
      await reloadWorkspace()
    } catch (error) {
      console.info('The comment stays unread.', threadId, error)
    }
  }

  function renderCommentMargin(): ReactElement | null {
    const documentIsShown =
      selectedRailRow?.documentType !== undefined &&
      activeDocument !== undefined &&
      questionnaire === undefined &&
      crystallisingDraft === undefined
    if (!documentIsShown) {
      return null
    }
    if (!threadsOpen) {
      return (
        <ClosedCommentsTab
          openCommentCount={openCommentCount}
          onOpen={() => {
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
    <div ref={setRowElement} data-workspace-row="" className="cad-workspace-row">
      <CollapsibleStageRail
        rows={workspace.stageRail}
        threads={workspace.threads}
        agentIsAbsent={agentIsAbsent}
        selectedStage={selectedRailRow?.stage}
        onSelectStage={onSelectStage}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {gateRow === undefined ? null : (
          <div className="cad-gate-bar-seat">
            <StageGateBar
              row={gateRow}
              openCommentCount={openCommentCount}
              busy={busy}
              saveState={saveState}
              shipped={shipped}
              onShowComments={
                threadsOpen
                  ? undefined
                  : () => {
                      setThreadsOpen(true)
                    }
              }
              agentIsAbsent={agentIsAbsent}
              hasResult={
                gateRow.stage === TICKET_CREATION_STAGE
                  ? hasTickets(milestones)
                  : activeDocument !== undefined
              }
              onApprove={() => {
                void moves.approve()
              }}
              onReturn={() => {
                void moves.returnTo(gateRow.stage)
              }}
            />
          </div>
        )}
        <RefusedActionNotice
          title={isLastStage ? 'The epic is not marked as shipped' : 'The stage did not change'}
          refusal={moves.refusal}
        />
        <RefusedActionNotice title="Your change was not applied" refusal={actionRefusal} />
        {renderStageBody()}
      </div>

      {renderCommentMargin()}
    </div>
  )
}
