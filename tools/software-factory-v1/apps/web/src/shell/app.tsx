import type { ReactElement } from 'react'
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router-dom'
import { GlassPanel } from '../design-system/primitives'
import { DesignSystemWorkbenchPage } from '../features/design-system/design-system-workbench-page'
import { EpicsBoardPage } from '../features/epics-board/epics-board-page'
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

function PlaceholderRoute({
  axis,
  title,
  subtitle,
}: {
  readonly axis: string
  readonly title: string
  readonly subtitle: string
}): ReactElement {
  return (
    <GlassPanel elevated padding="md">
      <div className="mb-1 font-[var(--cad-font-mono)] text-[10px] font-semibold text-[var(--cad-ink-2)]">
        {axis}
      </div>
      <h1 className="font-[var(--cad-font-head)] text-[20px] font-bold text-[var(--cad-ink)]">
        {title}
      </h1>
      <p className="mt-1 text-[13px] text-[var(--cad-ink-2)]">{subtitle}</p>
    </GlassPanel>
  )
}

function AppRouteTree(): ReactElement {
  return (
    <Routes>
      <Route element={<FactoryShell />}>
        <Route path="/" element={<EpicsBoardPage />} />
        <Route path="/planning" element={<PlanningBoardPage />} />
        <Route
          path="/epics/:slug"
          element={
            <PlaceholderRoute
              axis="WORKSPACE"
              title="Epic Workspace"
              subtitle="TipTap workspace scheduled in Task 2.3."
            />
          }
        />
        <Route
          path="/in-progress"
          element={
            <PlaceholderRoute
              axis="VIEW // 03"
              title="In Progress"
              subtitle="Mastra telemetry board scheduled in Task 2.4."
            />
          }
        />
        <Route path="/shipped" element={<ShippedArchivePage />} />
        <Route path="/inbox" element={<InboxPage />} />
        <Route path="/__design-system" element={<DesignSystemWorkbenchPage />} />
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
