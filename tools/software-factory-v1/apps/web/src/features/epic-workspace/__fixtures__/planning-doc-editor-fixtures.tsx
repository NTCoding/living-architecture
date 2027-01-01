import type { PlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import { render } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { PlanningDocEditor, type PlanningDocEditorProps } from '../planning-doc-editor'

function ignorePassageTops(): void {
  return undefined
}

function ignoreSelection(): void {
  return undefined
}

function WorkspaceScrollSeat({ children }: Readonly<{ children: ReactNode }>): ReactElement {
  return <div data-workspace-scroll="">{children}</div>
}

export function renderPlanningDocEditor(
  document: PlanningDocumentSnapshot,
  overrides: Partial<PlanningDocEditorProps> = {},
): void {
  render(
    <PlanningDocEditor
      document={document}
      syncState="synced"
      inlineThreads={[]}
      agentEdits={[]}
      selectedThreadId={undefined}
      draftAnchor={undefined}
      stageLabel="Problem definition"
      epicTitle="Another epic"
      saveState="saved"
      conflictMessage={undefined}
      onNotifyAgent={ignorePassageTops}
      onPassageTopsChange={ignorePassageTops}
      onRevisionShown={ignorePassageTops}
      onMarkDirty={ignorePassageTops}
      onSaveMarkdown={async () => 'revision-saved'}
      onReloadLatest={async () => undefined}
      onStartCommentThread={ignoreSelection}
      onSelectThread={ignoreSelection}
      onAcknowledgeEdit={async () => undefined}
      {...overrides}
    />,
    { wrapper: WorkspaceScrollSeat },
  )
}
