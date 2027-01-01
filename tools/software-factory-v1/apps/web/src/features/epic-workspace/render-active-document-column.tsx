import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import type { ReactElement } from 'react'
import { EmptyState, type AgentSyncState } from '../../design-system/primitives'
import { PlanningDocEditor, type DocumentSaveState } from './planning-doc-editor'
import type { SavePlanningDraft } from './use-planning-draft'

/** @riviere-role ui-component */
export interface ActiveDocumentColumnProps {
  readonly syncState: AgentSyncState
  readonly inlineThreads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly selectedThreadId: string | undefined
  readonly draftAnchor: TextPassageAnchor | undefined
  readonly stageLabel: string
  readonly epicTitle: string
  readonly saveState: DocumentSaveState
  readonly conflictMessage: string | undefined
  readonly onNotifyAgent: () => Promise<void> | void
  readonly onPassageTopsChange: (tops: Readonly<Record<string, number>>) => void
  readonly onRevisionShown: (revision: string) => void
  readonly onMarkDirty: () => void
  readonly onSaveMarkdown: SavePlanningDraft
  readonly onReloadLatest: () => Promise<void>
  readonly onStartCommentThread: (anchor: TextPassageAnchor) => void
  readonly onSelectThread: (threadId: string) => void
  readonly onAcknowledgeEdit: (noticeId: string) => Promise<void>
}

/** @riviere-role ui-component */
export function renderActiveDocumentColumn(
  activeDocument: PlanningDocumentSnapshot | undefined,
  props: ActiveDocumentColumnProps,
): ReactElement {
  if (activeDocument === undefined) {
    return (
      <EmptyState
        title="This document does not exist yet"
        description="The agent writes it when you approve the stages before it."
      />
    )
  }
  return (
    <PlanningDocEditor
      key={`${activeDocument.epicSlug}:${activeDocument.docType}`}
      document={activeDocument}
      {...props}
    />
  )
}
