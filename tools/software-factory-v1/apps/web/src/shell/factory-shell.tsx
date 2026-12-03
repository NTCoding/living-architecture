import { Activity, Check, FileText, Kanban, LayoutList } from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  CommandBar,
  type CommandBarStatusPill,
  CoordinateRuler,
  LayerRail,
  type LayerRailNavItem,
} from '../design-system/primitives'
import { useFactoryRuntime } from '../runtime/factory-context'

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

/** @riviere-role ui-shell */
export function FactoryShell(): ReactElement {
  const { client, refreshTick, serverOffline, notifyMutation, markServerOffline, markServerOnline } =
    useFactoryRuntime()
  const navigate = useNavigate()
  const location = useLocation()
  const [railCollapsed, setRailCollapsed] = useState(false)
  const [counts, setCounts] = useState<ShellCounts>(INITIAL_COUNTS)
  const [runtimeEnvironment, setRuntimeEnvironment] = useState<'sandbox' | 'repository'>(
    'repository',
  )

  useEffect(() => {
    const tracker = { cancelled: false }
    async function loadCounts(): Promise<void> {
      try {
        const [allEpics, runs, shipped, inbox, environment] = await Promise.all([
          client.getAllEpicsBoard(),
          client.listExecutionRuns(),
          client.getShippedArchive(),
          client.getInbox(),
          client.getRuntimeEnvironment === undefined
            ? Promise.resolve<'sandbox' | 'repository'>('repository')
            : client.getRuntimeEnvironment(),
        ])
        if (tracker.cancelled) {
          return
        }
        const activeRuns = runs.filter(
          (run) => run.status === 'running' || run.status === 'suspended',
        )
        setCounts({
          allEpicsCount:
            allEpics.planning.length + allEpics.backlog.length + allEpics.inProgress.length,
          planningCount: allEpics.planning.length,
          inProgressCount: activeRuns.length,
          shippedCount: shipped.epics.length,
          inboxUnreadCount: inbox.unreadCount,
        })
        setRuntimeEnvironment(environment)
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
    {
      id: 'epic-workspace',
      label: 'Epic Workspace',
      icon: <FileText size={14} />,
      active: location.pathname.startsWith('/epics/'),
      onSelect: () => {
        void navigate('/epics/software-factory-ux')
      },
    },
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

  const futureItems: readonly LayerRailNavItem[] = [
    { id: 'ideas', label: 'Ideas', disabled: true },
    { id: 'factory-map', label: 'Factory Map', disabled: true },
    { id: 'improvement', label: 'Improvement', disabled: true },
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
        statusPill={resolveStatusPill(serverOffline, client.runtimeMode, runtimeEnvironment)}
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
