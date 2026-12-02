import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import type { ReactElement } from 'react'
import { EmptyState } from '../../design-system/primitives'
import { PlanningDocEditor, type DocumentSaveState } from './planning-doc-editor'

/** @riviere-role ui-component */
export interface ActiveDocumentColumnProps {
  readonly inlineThreads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly selectedThreadId: string | undefined
  readonly saveState: DocumentSaveState
  readonly conflictMessage: string | undefined
  readonly expanded: boolean
  readonly notifyRequest: number
  readonly onPassageTopsChange: (tops: Readonly<Record<string, number>>) => void
  readonly onMarkDirty: () => void
  readonly onSaveMarkdown: (markdown: string, expectedRevision: string) => Promise<void>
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
        description="This planning document file is not seeded yet."
      />
    )
  }
  return <PlanningDocEditor document={activeDocument} {...props} />
}
