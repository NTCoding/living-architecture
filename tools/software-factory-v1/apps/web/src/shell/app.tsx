import type { ReactElement } from 'react'
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router-dom'
import { DesignSystemWorkbenchPage } from '../features/design-system/design-system-workbench-page'
import { EpicsBoardPage } from '../features/epics-board/epics-board-page'
import { EpicWorkspacePage } from '../features/epic-workspace/epic-workspace-page'
import { ExecutionBoardPage } from '../features/execution-board/execution-board-page'
import { QueuedTicketPage } from '../features/execution-board/queued-ticket-page'
import { RunDetailsPage } from '../features/execution-board/run-details-page'
import { InboxPage } from '../features/inbox/inbox-page'
import { PlanningBoardPage } from '../features/planning-board/planning-board-page'
import { ShippedArchivePage } from '../features/shipped-archive/shipped-archive-page'
import { EmptyState } from '../design-system/primitives'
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
        <Route path="/in-progress/queued/:issueNumber" element={<QueuedTicketPage />} />
        <Route path="/in-progress/:runId" element={<RunDetailsPage />} />
        <Route path="/shipped" element={<ShippedArchivePage />} />
        <Route path="/inbox" element={<InboxPage />} />
        <Route path="/__design-system" element={<DesignSystemWorkbenchPage />} />
        <Route
          path="*"
          element={
            <EmptyState
              title="Page not found"
              description="There is no page at this address. Choose one from the menu on the left."
            />
          }
        />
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
