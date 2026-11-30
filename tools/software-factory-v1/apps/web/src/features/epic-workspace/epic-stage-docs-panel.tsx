import type {
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  PlanningStage,
  PlanningStageRailRow,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { useFactoryRuntime } from '../../runtime/factory-context'
import type { FactoryEpicWorkspaceData } from '../../runtime/factory-client'
import { CommentThreadsMargin } from './comment-threads-margin'
import { EpicStageRail } from './epic-stage-rail'
import { StageGateBar } from './stage-gate-bar'
import { renderActiveDocumentColumn } from './render-active-document-column'
import type { DocumentSaveState } from './planning-doc-editor'
import { QuestionnairePanel } from './questionnaire-panel'
import { resolveQuestionnaireView } from './questionnaire-view'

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
      className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue)]"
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
  const epicSlug = workspace.epic.slug
  const docInlineThreads = workspace.threads.filter(
    (thread) => thread.docType === activeDocType && thread.anchorState === 'attached',
  )
  const openCommentCount = workspace.threads.filter(
    (thread) => thread.docType === activeDocType && thread.status === 'open',
  ).length
  const questionnaire = resolveQuestionnaireView({
    questions: workspace.questions,
    epicStage: workspace.epic.stage,
    selectedRailRow,
    activeDocument,
  })

  function handleStartCommentThread(anchor: TextPassageAnchor): void {
    setThreadsOpen(true)
    setDraftAnchor(anchor)
  }

  function handleSelectThread(threadId: string): void {
    setThreadsOpen(true)
    onSelectThread(threadId)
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

  return (
    <div className="flex items-start gap-3">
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

      <div className="min-w-0 flex-1 space-y-2">
        {approvalRefusal === undefined ? null : (
          <p className="m-0 rounded-cad border border-[var(--cad-crimson)]/40 bg-[var(--cad-crimson)]/5 px-3 py-2 text-[11.5px] text-[var(--cad-crimson)]">
            {approvalRefusal}
          </p>
        )}
        {selectedRailRow === undefined ? null : (
          <StageGateBar
            row={selectedRailRow}
            openCommentCount={openCommentCount}
            busy={busy}
            onApprove={() => {
              void runBusyAction(async () => {
                try {
                  await client.transitionEpicStage({ epicSlug, action: 'approve-current' })
                } catch (error) {
                  setApprovalRefusal(error instanceof Error ? error.message : 'Approval refused.')
                }
              })
            }}
            onReturn={(target) => {
              void runBusyAction(async () => {
                await client.transitionEpicStage({
                  epicSlug,
                  action: 'set-stage',
                  targetStage: target,
                })
              })
            }}
          />
        )}
        {questionnaire === undefined ? (
          renderActiveDocumentColumn(activeDocument, {
            inlineThreads: docInlineThreads,
            agentEdits: workspace.agentEdits,
            selectedThreadId,
            saveState,
            conflictMessage,
            expanded: !threadsOpen,
            busy,
            onMarkDirty,
            onSaveMarkdown,
            onReloadLatest: async () => {
              resetDocumentFeedback()
              await reloadWorkspace()
            },
            onStartCommentThread: handleStartCommentThread,
            onSelectThread: handleSelectThread,
            onAcknowledgeEdit: (noticeId) =>
              runBusyAction(async () => {
                await client.acknowledgeAgentEdit({ epicSlug, noticeId })
              }),
          })
        ) : (
          <QuestionnairePanel
            questions={questionnaire}
            busy={busy}
            onAnswer={async (questionId, answer) => {
              await runBusyAction(async () => {
                await client.answerPlanningQuestion({ epicSlug, questionId, answer })
                await reloadWorkspace()
              })
            }}
            onClear={async (questionId) => {
              await runBusyAction(async () => {
                await client.clearPlanningQuestionAnswer({ epicSlug, questionId })
                await reloadWorkspace()
              })
            }}
          />
        )}
      </div>

      {threadsOpen ? (
        <CommentThreadsMargin
          docType={activeDocType}
          threads={workspace.threads}
          selectedThreadId={selectedThreadId}
          draftAnchor={draftAnchor}
          busy={busy}
          onSelectThread={onSelectThread}
          onCreateThread={handleCreateThread}
          onCancelDraftThread={() => {
            setDraftAnchor(undefined)
          }}
          onReplyThread={(threadId, body) =>
            runBusyAction(async () => {
              await client.replyToCommentThread({ epicSlug, threadId, body })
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
      ) : (
        <RailExpandButton
          ariaLabel="Expand threads panel"
          title="Show threads"
          direction="left"
          onClick={() => {
            setThreadsOpen(true)
          }}
        />
      )}
    </div>
  )
}
