import type { PlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import { render } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { PlanningDocEditor } from '../planning-doc-editor'

const STAGE_LABEL = 'Stage 01 · Problem definition'

function ignorePassageTops(): void {
  return undefined
}

function ignoreSelection(): void {
  return undefined
}

function WorkspaceScrollSeat({ children }: Readonly<{ children: ReactNode }>): ReactElement {
  return <div data-workspace-scroll="">{children}</div>
}

export function renderPlanningDocEditor(document: PlanningDocumentSnapshot): void {
  render(
    <PlanningDocEditor
      document={document}
      stageLabel={STAGE_LABEL}
      syncState="synced"
      inlineThreads={[]}
      agentEdits={[]}
      selectedThreadId={undefined}
      saveState="saved"
      conflictMessage={undefined}
      expanded={false}
      onNotifyAgent={ignorePassageTops}
      onPassageTopsChange={ignorePassageTops}
      onRevisionShown={ignorePassageTops}
      onMarkDirty={ignorePassageTops}
      onSaveMarkdown={async () => 'revision-saved'}
      onReloadLatest={async () => undefined}
      onStartCommentThread={ignoreSelection}
      onSelectThread={ignoreSelection}
      onAcknowledgeEdit={async () => undefined}
    />,
    { wrapper: WorkspaceScrollSeat },
  )
}
