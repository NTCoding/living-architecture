import type { ReactElement } from 'react'
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router-dom'
import { AllStagesMockupsPage } from '../features/mockups/all-stages-mockups-page'
import { CommentSectionCadMockupsPage } from '../features/comment-cad-mockups/comment-section-cad-mockups-page'
import { CommentSurfacesMockupsPage } from '../features/comment-surfaces-mockups/comment-surfaces-mockups-page'
import { CommentSectionMockupsPage } from '../features/mockups/comment-section-mockups-page'
import { StageFlowMockupsPage } from '../features/mockups/stage-flow-mockups-page'
import { WorkingIndicatorMockupsPage } from '../features/mockups/working-indicator-mockups-page'
import { WorkingAnimationCadMockupsPage } from '../features/working-cad-mockups/working-animation-cad-mockups-page'
import { ReadingCanvasCadMockupsPage } from '../features/reading-cad-mockups/reading-canvas-cad-mockups-page'
import { DesignSystemWorkbenchPage } from '../features/design-system/design-system-workbench-page'
import { EpicsBoardPage } from '../features/epics-board/epics-board-page'
import { EpicWorkspacePage } from '../features/epic-workspace/epic-workspace-page'
import { ExecutionBoardPage } from '../features/execution-board/execution-board-page'
import { RunDetailsPage } from '../features/execution-board/run-details-page'
import { InboxPage } from '../features/inbox/inbox-page'
import { PlanningBoardPage } from '../features/planning-board/planning-board-page'
import { ShippedArchivePage } from '../features/shipped-archive/shipped-archive-page'
import type { FactoryClient } from '../runtime/factory-client'
import { FactoryClientProvider } from '../runtime/factory-context'
import { FactoryShell } from './factory-shell'

/** @riviere-role ui-shell */
export interface FactoryAppProps {
  readonly client: FactoryClient
  readonly initialEntries?: readonly string[] | undefined
}

function AppRouteTree(): ReactElement {
  return (
    <Routes>
      <Route element={<FactoryShell />}>
        <Route path="/" element={<EpicsBoardPage />} />
        <Route path="/planning" element={<PlanningBoardPage />} />
        <Route path="/epics/:slug" element={<EpicWorkspacePage />} />
        <Route path="/in-progress" element={<ExecutionBoardPage />} />
        <Route path="/in-progress/:runId" element={<RunDetailsPage />} />
        <Route path="/shipped" element={<ShippedArchivePage />} />
        <Route path="/inbox" element={<InboxPage />} />
        <Route path="/__design-system" element={<DesignSystemWorkbenchPage />} />
        <Route path="/__mockups/stage-flow" element={<StageFlowMockupsPage />} />
        <Route path="/__mockups/comment-section" element={<CommentSectionMockupsPage />} />
        <Route path="/__mockups/comment-section-cad" element={<CommentSectionCadMockupsPage />} />
        <Route
          path="/__mockups/working-animation-cad"
          element={<WorkingAnimationCadMockupsPage />}
        />
        <Route
          path="/__mockups/reading-canvas-cad"
          element={<ReadingCanvasCadMockupsPage />}
        />
        <Route path="/__mockups/comment-surfaces" element={<CommentSurfacesMockupsPage />} />
        <Route path="/__mockups/working-indicator" element={<WorkingIndicatorMockupsPage />} />
        <Route path="/__mockups/all-stages" element={<AllStagesMockupsPage />} />
      </Route>
    </Routes>
  )
}

/** @riviere-role ui-shell */
export function FactoryApp({ client, initialEntries }: Readonly<FactoryAppProps>): ReactElement {
  if (initialEntries !== undefined) {
    return (
      <FactoryClientProvider client={client}>
        <MemoryRouter initialEntries={[...initialEntries]}>
          <AppRouteTree />
        </MemoryRouter>
      </FactoryClientProvider>
    )
  }
  return (
    <FactoryClientProvider client={client}>
      <BrowserRouter>
        <AppRouteTree />
      </BrowserRouter>
    </FactoryClientProvider>
  )
}
