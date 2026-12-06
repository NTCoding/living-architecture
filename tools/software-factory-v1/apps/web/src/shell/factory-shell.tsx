import { Activity, Check, FileText, Kanban, LayoutList } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  CommandBar,
  type CommandBarStatusPill,
  CoordinateRuler,
  LayerRail,
  type LayerRailDisabledNavItem,
  type LayerRailNavItem,
} from '../design-system/primitives'
import type { FactoryRuntimeReport } from '../runtime/factory-client'
import { useFactoryRuntime } from '../runtime/factory-context'
import { resolveBrowserStorage } from '../runtime/local-factory-client'
import {
  epicSlugInPath,
  epicToOpenIn,
  lastOpenedEpicMemoryIn,
  type RailEpic,
} from './epic-rail'

interface ShellCounts {
  readonly allEpicsCount: number
  readonly planningCount: number
  readonly inProgressCount: number
  readonly shippedCount: number
  readonly inboxUnreadCount: number
}

const INITIAL_COUNTS: ShellCounts = {
  allEpicsCount: 0,
  planningCount: 0,
  inProgressCount: 0,
  shippedCount: 0,
  inboxUnreadCount: 0,
}

const EPIC_WORKSPACE_ITEM_ID = 'epic-workspace'

function resolveStatusPill(
  serverOffline: boolean,
  runtimeMode: 'local' | 'bff',
  runtimeEnvironment: 'sandbox' | 'repository',
): CommandBarStatusPill | undefined {
  if (serverOffline) {
    return {
      label: 'SERVER OFFLINE',
      tooltip: 'The local factory server stopped responding. Restart it and refresh.',
      tone: 'crimson',
    }
  }
  if (runtimeMode === 'local') {
    return {
      label: 'DEMO DATA',
      tooltip: 'Using browser demo data. Edits are stored locally in this browser, not in your repository.',
      tone: 'amber',
    }
  }
  if (runtimeEnvironment === 'sandbox') {
    return {
      label: 'SANDBOX',
      tooltip: 'Using disposable test data in .test-sandbox. Edits will not touch your repository.',
      tone: 'amber',
    }
  }
  return undefined
}

function resolveAgentPill(
  runtimeReport: FactoryRuntimeReport | undefined,
): CommandBarStatusPill | undefined {
  if (runtimeReport === undefined) {
    return undefined
  }
  if (runtimeReport.agentMode === 'pi') {
    return {
      label: 'AGENT: pi',
      tooltip: 'This run started pi to answer each stage. Attach no agent of your own.',
      tone: 'teal',
    }
  }
  if (runtimeReport.agentLastSeenAt === null) {
    return {
      label: 'AGENT: not seen yet',
      tooltip: 'No agent has looked for work yet. Run the agent bridge beside this run to attach one.',
      tone: 'teal',
    }
  }
  return {
    label: `AGENT: last seen ${seenTimeOf(runtimeReport.agentLastSeenAt)}`,
    tooltip: 'The last time an agent looked for work. The bridge ends when it prints a prompt.',
    tone: 'teal',
  }
}

function seenTimeOf(lastSeenAt: string): string {
  return new Date(lastSeenAt).toTimeString().slice(0, 8)
}

function epicWorkspaceItemOf(
  epicSlug: string | undefined,
  active: boolean,
  onOpenEpic: (epicSlug: string) => void,
): LayerRailNavItem {
  const label = 'Epic Workspace'
  const icon = <FileText size={14} />
  if (epicSlug === undefined) {
    return {
      id: EPIC_WORKSPACE_ITEM_ID,
      label,
      icon,
      disabled: true,
      disabledNote: 'NO EPICS',
    }
  }
  return {
    id: EPIC_WORKSPACE_ITEM_ID,
    label,
    icon,
    active,
    onSelect: () => {
      onOpenEpic(epicSlug)
    },
  }
}

/** @riviere-role ui-shell */
export function FactoryShell(): ReactElement {
  const { client, refreshTick, serverOffline, notifyMutation, markServerOffline, markServerOnline } =
    useFactoryRuntime()
  const navigate = useNavigate()
  const location = useLocation()
  const lastOpenedEpic = useMemo(() => lastOpenedEpicMemoryIn(resolveBrowserStorage()), [])
  const [railCollapsed, setRailCollapsed] = useState(false)
  const [counts, setCounts] = useState<ShellCounts>(INITIAL_COUNTS)
  const [epics, setEpics] = useState<readonly RailEpic[]>([])
  const [lastOpenedSlug, setLastOpenedSlug] = useState<string | undefined>(() =>
    lastOpenedEpic.read(),
  )
  const [runtimeReport, setRuntimeReport] = useState<FactoryRuntimeReport | undefined>(undefined)

  useEffect(() => {
    const tracker = { cancelled: false }
    async function loadCounts(): Promise<void> {
      try {
        const [allEpics, runs, shipped, inbox, runtime] = await Promise.all([
          client.getAllEpicsBoard(),
          client.listExecutionRuns(),
          client.getShippedArchive(),
          client.getInbox(),
          client.getRuntimeReport === undefined
            ? Promise.resolve<FactoryRuntimeReport | undefined>(undefined)
            : client.getRuntimeReport(),
        ])
        if (tracker.cancelled) {
          return
        }
        const activeRuns = runs.filter(
          (run) => run.status === 'running' || run.status === 'suspended',
        )
        const boardEpics = [...allEpics.planning, ...allEpics.backlog, ...allEpics.inProgress]
        setCounts({
          allEpicsCount: boardEpics.length,
          planningCount: allEpics.planning.length,
          inProgressCount: activeRuns.length,
          shippedCount: shipped.epics.length,
          inboxUnreadCount: inbox.unreadCount,
        })
        setEpics(boardEpics.map((epic) => ({ slug: epic.slug, updatedAt: epic.updatedAt })))
        setRuntimeReport(runtime)
        markServerOnline()
      } catch {
        if (!tracker.cancelled) {
          markServerOffline()
        }
      }
    }
    void loadCounts()
    return () => {
      tracker.cancelled = true
    }
  }, [client, markServerOffline, markServerOnline, refreshTick])

  const openedEpicSlug = epicSlugInPath(location.pathname)

  useEffect(() => {
    if (openedEpicSlug === undefined) {
      return
    }
    lastOpenedEpic.remember(openedEpicSlug)
    setLastOpenedSlug(openedEpicSlug)
  }, [lastOpenedEpic, openedEpicSlug])

  const epicToOpen = epicToOpenIn(epics, lastOpenedSlug)

  const workItems: readonly LayerRailNavItem[] = [
    {
      id: 'all-epics',
      label: 'All Epics',
      icon: <Kanban size={14} />,
      count: counts.allEpicsCount,
      active: location.pathname === '/',
      onSelect: () => {
        void navigate('/')
      },
    },
    {
      id: 'planning',
      label: 'Planning',
      icon: <LayoutList size={14} />,
      count: counts.planningCount,
      active: location.pathname === '/planning',
      onSelect: () => {
        void navigate('/planning')
      },
    },
    {
      id: 'in-progress',
      label: 'In Progress',
      icon: <Activity size={14} />,
      count: counts.inProgressCount,
      active: location.pathname.startsWith('/in-progress'),
      onSelect: () => {
        void navigate('/in-progress')
      },
    },
    epicWorkspaceItemOf(epicToOpen, location.pathname.startsWith('/epics/'), (epicSlug) => {
      void navigate(`/epics/${encodeURIComponent(epicSlug)}`)
    }),
    {
      id: 'shipped',
      label: 'Shipped',
      icon: <Check size={14} />,
      count: counts.shippedCount,
      active: location.pathname === '/shipped',
      onSelect: () => {
        void navigate('/shipped')
      },
    },
  ]

  const futureItems: readonly LayerRailDisabledNavItem[] = [
    { id: 'ideas', label: 'Ideas', disabled: true, disabledNote: 'SOON' },
    { id: 'factory-map', label: 'Factory Map', disabled: true, disabledNote: 'SOON' },
    { id: 'improvement', label: 'Improvement', disabled: true, disabledNote: 'SOON' },
  ]

  const handleResetDemoData =
    client.runtimeMode === 'local' && client.resetDemoData !== undefined
      ? () => {
          void client.resetDemoData?.().then(() => {
            notifyMutation()
          })
        }
      : undefined

  return (
    <div className="grid h-screen grid-rows-[48px_22px_minmax(0,1fr)] overflow-hidden">
      <CommandBar
        statusPill={resolveStatusPill(
          serverOffline,
          client.runtimeMode,
          runtimeReport === undefined ? 'repository' : runtimeReport.environment,
        )}
        agentPill={resolveAgentPill(runtimeReport)}
        inboxUnreadCount={counts.inboxUnreadCount}
        inboxActive={location.pathname === '/inbox'}
        onToggleRail={() => {
          setRailCollapsed((prev) => !prev)
        }}
        onOpenInbox={() => {
          void navigate('/inbox')
        }}
        onResetDemoData={handleResetDemoData}
      />
      <CoordinateRuler />
      <div className="cad-stage">
        <div className="flex h-full min-h-0 gap-3">
          <LayerRail
            collapsed={railCollapsed}
            workItems={workItems}
            futureItems={futureItems}
          />
          <main
            data-workspace-scroll=""
            className="cad-workspace-scroll min-h-0 min-w-0 flex-1 overflow-x-auto overflow-y-auto px-1.5 py-1"
          >
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
