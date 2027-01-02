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
  readonly stageLabel: string
  readonly syncState: AgentSyncState
  readonly inlineThreads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly selectedThreadId: string | undefined
  readonly saveState: DocumentSaveState
  readonly conflictMessage: string | undefined
  readonly expanded: boolean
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
        title="Document missing"
        description="The agent writes this document when the step before it is approved."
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
