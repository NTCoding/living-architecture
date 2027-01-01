import { Activity, CircleCheck, FileText, Kanban, ListTodo } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  CommandBar,
  MainMenu,
  type CommandBarStatus,
  type MainMenuItem,
} from '../design-system/primitives'
import { absentAgentIn, stepsToConnectAnAgent } from '../runtime/absent-agent'
import type { FactoryRuntimeReport } from '../runtime/factory-client'
import { useFactoryRuntime } from '../runtime/factory-context'
import { useRuntimeReport, type RuntimeReportReading } from '../runtime/use-runtime-report'
import { resolveBrowserStorage } from '../runtime/local-factory-client'
import { epicSlugInPath, lastOpenedEpicIn, lastOpenedEpicMemoryIn } from './last-opened-epic'
import { useShellCounts } from './use-shell-counts'

function resolveFactoryStatus(
  serverOffline: boolean,
  runtimeMode: 'local' | 'bff',
  runtimeReport: FactoryRuntimeReport | undefined,
): CommandBarStatus | undefined {
  if (serverOffline) {
    return {
      label: 'The factory has stopped',
      tooltip: 'Start the factory in your terminal and reload this page.',
      tone: 'crimson',
    }
  }
  if (runtimeMode === 'local') {
    return {
      label: 'Examples only',
      tooltip: 'These are examples. Your edits stay in this browser and never reach a repository.',
      tone: 'amber',
    }
  }
  if (runtimeReport?.readOnly === true) {
    return {
      label: runtimeReport.environment === 'sandbox' ? 'Test data, read-only' : 'Read-only',
      tooltip: 'The factory was started with --read-only, so it refuses every change.',
      tone: 'amber',
    }
  }
  if (runtimeReport?.environment === 'sandbox') {
    return {
      label: 'Test data',
      tooltip: 'The factory was started with made-up epics. Nothing here touches your repository.',
      tone: 'amber',
    }
  }
  return undefined
}

const PLANNING_AGENT_WORK =
  'This agent writes your planning documents. Tickets are implemented without it.'

function resolveAgentStatus(
  reading: RuntimeReportReading | undefined,
): CommandBarStatus | undefined {
  if (reading === undefined) {
    return undefined
  }
  if (reading.report.agentMode === 'pi') {
    return {
      label: 'Planning agent connected',
      tooltip: 'The factory starts its own agent for every stage, so you connect none.',
      tone: 'teal',
    }
  }
  const absentAgent = absentAgentIn(reading, undefined)
  switch (absentAgent?.kind) {
    case 'never-seen':
      return {
        label: 'Planning agent not connected',
        tooltip: `${PLANNING_AGENT_WORK} ${stepsToConnectAnAgent()}`,
        tone: 'amber',
      }
    case 'gone-quiet':
      return {
        label: `Planning agent not seen since ${timeOf(absentAgent.lastSeenAt)}`,
        tooltip: `${PLANNING_AGENT_WORK} ${stepsToConnectAnAgent()}`,
        tone: 'amber',
      }
    case undefined:
      return {
        label: 'Planning agent connected',
        tooltip: `${PLANNING_AGENT_WORK} It was last here at ${timeOf(String(reading.report.agentLastSeenAt))}.`,
        tone: 'teal',
      }
  }
}

function timeOf(lastSeenAt: string): string {
  return new Date(lastSeenAt).toTimeString().slice(0, 5)
}

interface MenuPage {
  readonly path: string
  readonly label: string
  readonly icon: ReactNode
}

const MENU_PAGES: readonly MenuPage[] = [
  { path: '/', label: 'All epics', icon: <Kanban size={18} /> },
  { path: '/planning', label: 'Planning', icon: <ListTodo size={18} /> },
  { path: '/in-progress', label: 'In progress', icon: <Activity size={18} /> },
  { path: '/shipped', label: 'Shipped', icon: <CircleCheck size={18} /> },
]

/** @riviere-role ui-shell */
export function FactoryShell(): ReactElement {
  const { client, serverOffline, notifyMutation } = useFactoryRuntime()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const lastOpenedEpicMemory = useMemo(() => lastOpenedEpicMemoryIn(resolveBrowserStorage()), [])
  const [menuCollapsed, setMenuCollapsed] = useState(false)
  const counts = useShellCounts()
  const [lastOpenedSlug, setLastOpenedSlug] = useState<string | undefined>(() =>
    lastOpenedEpicMemory.read(),
  )
  const runtimeReading = useRuntimeReport()
  const openedEpicSlug = epicSlugInPath(pathname)

  useEffect(() => {
    if (openedEpicSlug === undefined) {
      return
    }
    lastOpenedEpicMemory.remember(openedEpicSlug)
    setLastOpenedSlug(openedEpicSlug)
  }, [lastOpenedEpicMemory, openedEpicSlug])

  const menuItems = MENU_PAGES.map(
    ({ path, ...page }): MainMenuItem => ({
      ...page,
      id: path,
      active: path === '/' ? pathname === path : pathname.startsWith(path),
      onSelect: () => {
        void navigate(path)
      },
    }),
  )
  const lastOpenedEpic = lastOpenedEpicIn(counts?.epics ?? [], lastOpenedSlug)

  const handleResetDemoData =
    client.runtimeMode === 'local' && client.resetDemoData !== undefined
      ? () => {
          void client.resetDemoData?.().then(() => {
            notifyMutation()
          })
        }
      : undefined

  return (
    <div className="grid h-screen grid-rows-[56px_minmax(0,1fr)] overflow-hidden">
      <CommandBar
        factoryStatus={resolveFactoryStatus(
          serverOffline,
          client.runtimeMode,
          runtimeReading?.report,
        )}
        agentStatus={serverOffline ? undefined : resolveAgentStatus(runtimeReading)}
        inboxCount={counts?.inboxCount ?? 0}
        inboxActive={pathname === '/inbox'}
        onToggleMenu={() => {
          setMenuCollapsed((collapsed) => !collapsed)
        }}
        onOpenInbox={() => {
          void navigate('/inbox')
        }}
        onResetDemoData={handleResetDemoData}
      />
      <div className="cad-stage flex">
        <MainMenu
          collapsed={menuCollapsed}
          items={menuItems}
          lastOpenedEpic={
            lastOpenedEpic === undefined
              ? undefined
              : {
                  id: lastOpenedEpic.slug,
                  label: lastOpenedEpic.title,
                  icon: <FileText size={18} />,
                  active: openedEpicSlug === lastOpenedEpic.slug,
                  onSelect: () => {
                    void navigate(`/epics/${encodeURIComponent(lastOpenedEpic.slug)}`)
                  },
                }
          }
        />
        <main
          data-workspace-scroll=""
          className="cad-workspace-scroll min-h-0 min-w-0 flex-1 overflow-x-auto overflow-y-auto"
        >
          <Outlet />
        </main>
      </div>
    </div>
  )
}
