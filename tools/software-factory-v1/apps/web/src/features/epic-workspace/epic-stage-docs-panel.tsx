import type {
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  PlanningStage,
  PlanningStageRailRow,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useState, type ReactElement } from 'react'
import { CrystallisingSheet } from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import type {
  FactoryEpicWorkspaceData,
  FactoryMilestoneTicketsData,
} from '../../runtime/factory-client'
import { CommentThreadsMargin } from './comment-threads-margin'
import { resolveCrystallisingDraft } from './crystallising-draft'
import { resolveAnsweredProposals } from './answered-proposals'
import { EpicCompletionSummary } from './epic-completion-summary'
import { EpicStageRail } from './epic-stage-rail'
import { StageGateBar } from './stage-gate-bar'
import { renderActiveDocumentColumn } from './render-active-document-column'
import type { DocumentSaveState } from './planning-doc-editor'
import { QuestionnairePanel } from './questionnaire-panel'
import { resolveQuestionnaireView } from './questionnaire-view'
import { MilestoneTicketsPanel } from './milestone-tickets-panel'
import { marginFitsRow } from './margin-seat'
import { arePlateMeasurementsEqual } from './passage-alignment'

// Task creation writes no document: it creates the GitHub milestone and one issue per deliverable,
// so the column shows the tickets that step made instead of the plan the step before it wrote.
const TICKET_CREATION_STAGE: PlanningStage = 'task-creation'

function RailExpandButton({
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
      className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue-ink)]"
    >
      {direction === 'right' ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
    </button>
  )
}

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
  readonly onSaveMarkdown: (markdown: string, expectedRevision: string) => Promise<void>
  readonly resetDocumentFeedback: () => void
  readonly reloadWorkspace: () => Promise<void>
  readonly runBusyAction: (task: () => Promise<void>) => Promise<void>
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
}: Readonly<EpicStageDocsPanelProps>): ReactElement {
  const { client } = useFactoryRuntime()
  const [railOpen, setRailOpen] = useState(true)
  const [threadsOpen, setThreadsOpen] = useState(true)
  const [draftAnchor, setDraftAnchor] = useState<TextPassageAnchor | undefined>(undefined)
  const [approvalRefusal, setApprovalRefusal] = useState<string | undefined>(undefined)
  // The bar's notify control asks the editor to send the draft it is holding;
  // each request is one bump of this count.
  const [notifyRequest, setNotifyRequest] = useState(0)
  // Only pressing the sync control tells the agent about an edit. Typing and the autosave that
  // follows it say nothing to the agent, so they may not turn the control green again.
  const [draftNotified, setDraftNotified] = useState(true)
  const [passageTops, setPassageTops] = useState<Readonly<Record<string, number>>>({})
  const [rowElement, setRowElement] = useState<HTMLDivElement | null>(null)
  const [rowWidth, setRowWidth] = useState<number | undefined>(undefined)
  const epicSlug = workspace.epic.slug
  const docInlineThreads = workspace.threads.filter(
    (thread) => thread.docType === activeDocType && thread.anchorState === 'attached',
  )
  const openCommentCount = workspace.threads.filter(
    (thread) => thread.docType === activeDocType && thread.status === 'open',
  ).length
  const questionnaire = resolveQuestionnaireView({
    questions: workspace.questions,
    selectedRailRow,
  })
  const crystallisingDraft =
    questionnaire === undefined
      ? resolveCrystallisingDraft({ row: selectedRailRow, activeDocument })
      : undefined

  useEffect(() => {
    setDraftNotified(true)
  }, [epicSlug, activeDocType])

  useLayoutEffect(() => {
    if (rowElement === null) {
      return
    }
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setRowWidth(entry.contentRect.width)
      }
    })
    observer.observe(rowElement)
    return () => {
      observer.disconnect()
    }
  }, [rowElement])

  // A row too narrow for the margin gives its seat back to the prose and the reader opens it again
  // from the row's own control. The width is what closes it, so a reader who opens it at that width
  // keeps it open until the row is measured again.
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
    setPassageTops((previous) =>
      arePlateMeasurementsEqual(previous, tops) ? previous : tops,
    )
  }, [])

  function handleSelectThread(threadId: string): void {
    setThreadsOpen(true)
    onSelectThread(threadId)
  }

  function handleMarkDirty(): void {
    setDraftNotified(false)
    onMarkDirty()
  }

  async function handleCreateThread(body: string): Promise<void> {
    await runBusyAction(async () => {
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
    // Planning is finished at the last stage: there is no artefact to edit there, so the column
    // says planning is done instead of opening an editor on a document that stage never wrote.
    if (selectedRailRow?.ordinal === workspace.stageRail.length) {
      return <EpicCompletionSummary />
    }
    if (selectedRailRow?.stage === TICKET_CREATION_STAGE) {
      return <MilestoneTicketsPanel data={milestones} loading={milestonesLoading} />
    }
    if (questionnaire !== undefined) {
      return (
        <div className="cad-paper-surface">
          <div className="px-6 pt-4 pb-4">
            <div className="cad-prose-measure mx-auto">
              <QuestionnairePanel
                questionnaire={questionnaire}
                busy={busy}
                onSendAnswers={async (answers) => {
                  await runBusyAction(async () => {
                    await client.sendPlanningStageAnswers({
                      epicSlug,
                      stage: questionnaire.stage,
                      answers,
                    })
                    await reloadWorkspace()
                  })
                }}
              />
            </div>
          </div>
        </div>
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
      inlineThreads: docInlineThreads,
      agentEdits: workspace.agentEdits,
      selectedThreadId,
      saveState,
      conflictMessage,
      expanded: !threadsOpen,
      notifyRequest,
      onPassageTopsChange: handlePassageTopsChange,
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

  function renderCommentMargin(): ReactElement {
    // A step with no document has nothing to comment on, so its margin column stays empty: no plate,
    // no border, no header. The space is held open rather than given back to the centre column,
    // because a column that widens here would move the card sideways on the one step where the
    // reader is meant to see the same page they saw on the step before it.
    if (selectedRailRow?.documentType === undefined) {
      return <div aria-hidden="true" className="cad-comment-margin-column" />
    }
    if (!threadsOpen) {
      return (
        <RailExpandButton
          ariaLabel="Expand threads panel"
          title="Show threads"
          direction="left"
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
        onSelectThread={onSelectThread}
        onCreateThread={handleCreateThread}
        onCancelDraftThread={() => {
          setDraftAnchor(undefined)
        }}
        onReplyThread={async (threadId, body) => {
          await runBusyAction(async () => {
            await client.replyToCommentThread({ epicSlug, threadId, body })
            for (const notice of resolveAnsweredProposals({
              agentEdits: workspace.agentEdits,
              threads: workspace.threads,
              threadId,
            })) {
              await client.acknowledgeAgentEdit({ epicSlug, noticeId: notice.id })
            }
          })
        }}
        onMarkThreadRead={(threadId) =>
          runBusyAction(async () => {
            await client.markCommentThreadRead({ epicSlug, threadId })
          })
        }
        onResolveThread={(threadId) =>
          runBusyAction(async () => {
            await client.resolveCommentThread({ epicSlug, threadId })
          })
        }
        onReopenThread={(threadId) =>
          runBusyAction(async () => {
            await client.reopenCommentThread({ epicSlug, threadId })
          })
        }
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
          <RailExpandButton
            ariaLabel="Expand stage rail"
            title="Show stages"
            direction="right"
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
              agentHasRead={draftNotified}
              errorMessage={approvalRefusal}
              onNotifyAgent={() => {
                setDraftNotified(true)
                setNotifyRequest((request) => request + 1)
              }}
              onApprove={() => {
                void runBusyAction(async () => {
                  try {
                    await client.transitionEpicStage({ epicSlug, action: 'approve-draft' })
                    setApprovalRefusal(undefined)
                  } catch (error) {
                    setApprovalRefusal(
                      error instanceof Error ? error.message : 'Approval refused.',
                    )
                  }
                })
              }}
            />
          </div>
        )}
        {renderStageBody()}
      </div>

      {/* The margin belongs to a step that has a document to comment on, and only that step. */}
      <div className="col-start-4">{renderCommentMargin()}</div>
    </div>
  )
}
