import { Activity, Check, FileText, Kanban, LayoutList } from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  CommandBar,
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
  readonly activeRunCount: number
  readonly anomalyText?: string | undefined
  readonly inboxUnreadCount: number
}

const INITIAL_COUNTS: ShellCounts = {
  allEpicsCount: 0,
  planningCount: 0,
  inProgressCount: 0,
  shippedCount: 0,
  activeRunCount: 0,
  inboxUnreadCount: 0,
}

/** @riviere-role ui-shell */
export function FactoryShell(): ReactElement {
  const { client, refreshTick, notifyMutation } = useFactoryRuntime()
  const navigate = useNavigate()
  const location = useLocation()
  const [railCollapsed, setRailCollapsed] = useState(false)
  const [counts, setCounts] = useState<ShellCounts>(INITIAL_COUNTS)

  useEffect(() => {
    const tracker = { cancelled: false }
    async function loadCounts(): Promise<void> {
      const [allEpics, runs, shipped, inbox] = await Promise.all([
        client.getAllEpicsBoard(),
        client.listExecutionRuns(),
        client.getShippedArchive(),
        client.getInbox(),
      ])
      if (tracker.cancelled) {
        return
      }
      const activeRuns = runs.filter(
        (run) => run.status === 'running' || run.status === 'suspended',
      )
      const anomalyRun = runs.find((run) => run.hasAnomaly)
      setCounts({
        allEpicsCount:
          allEpics.planning.length + allEpics.backlog.length + allEpics.inProgress.length,
        planningCount: allEpics.planning.length,
        inProgressCount: activeRuns.length,
        shippedCount: shipped.epics.length,
        activeRunCount: activeRuns.length,
        anomalyText:
          anomalyRun === undefined ? undefined : `#${String(anomalyRun.issueNumber)} ANOMALY`,
        inboxUnreadCount: inbox.unreadCount,
      })
    }
    void loadCounts()
    return () => {
      tracker.cancelled = true
    }
  }, [client, refreshTick])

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
      active: location.pathname === '/in-progress',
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
    <div className="min-h-screen">
      <CommandBar
        runtimeMode={client.runtimeMode}
        activeRunCount={counts.activeRunCount}
        anomalyText={counts.anomalyText}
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
        <div className="flex min-h-[calc(100vh-94px)] gap-3">
          <LayerRail
            collapsed={railCollapsed}
            onCollapse={() => {
              setRailCollapsed(true)
            }}
            workItems={workItems}
            futureItems={futureItems}
            footerText={`SOURCE: ${client.sourceLabel}\nMODE: ${client.runtimeMode.toUpperCase()}`}
          />
          <main className="min-w-0 flex-1 overflow-x-auto px-1.5 py-1">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
