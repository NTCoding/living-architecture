import { useState, type ReactElement } from 'react'
import {
  Button,
  CadCard,
  CommandBar,
  CoordinateRuler,
  DataTable,
  EmptyState,
  ErrorNotice,
  FlowNodeStrip,
  GlassPanel,
  LayerRail,
  MarkdownText,
  Modal,
  SegmentedControl,
  StatusSignal,
} from '../../design-system/primitives'

/** @riviere-role ui-page */
export function DesignSystemWorkbenchPage(): ReactElement {
  const [segmentValue, setSegmentValue] = useState<'timelines' | 'board'>('timelines')
  const [modalOpen, setModalOpen] = useState(false)
  const [railCollapsed, setRailCollapsed] = useState(false)

  return (
    <section className="space-y-4" aria-label="Living CAD Design System Workbench">
      <GlassPanel padding="sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--cad-navy)]">
              DS // 13 PRIMITIVES
            </span>
            <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
              Living CAD Component Workbench
            </h1>
          </div>
          <Button
            variant="primary"
            onClick={() => {
              setModalOpen(true)
            }}
          >
            Open Modal Primitive
          </Button>
        </div>
      </GlassPanel>

      <GlassPanel elevated padding="md">
        <div className="mb-2 font-mono text-[10.5px] font-semibold uppercase text-[var(--cad-ink-2)]">
          CommandBar + CoordinateRuler + LayerRail
        </div>
        <div className="overflow-hidden rounded-cad border border-[var(--cad-line)]">
          <CommandBar
            statusPill={{
              label: 'DEMO DATA',
              tooltip: 'Preview pill shown only in sandbox/demo mode or when server is offline.',
              tone: 'amber',
            }}
            inboxUnreadCount={4}
            onToggleRail={() => {
              setRailCollapsed((prev) => !prev)
            }}
            onOpenInbox={() => undefined}
            onResetDemoData={() => undefined}
          />
          <CoordinateRuler rightLabel="PREVIEW // WORKBENCH" />
          <div className="p-3">
            <LayerRail
              collapsed={railCollapsed}
              workItems={[
                { id: 'all', label: 'All Epics', count: 5, active: true },
                { id: 'plan', label: 'Planning', count: 3 },
              ]}
              futureItems={[{ id: 'ideas', label: 'Ideas', disabled: true, disabledNote: 'SOON' }]}
            />
          </div>
        </div>
      </GlassPanel>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <CadCard
          code="EP-15"
          statusLabel="STAGE 3 OF 8 · PRD · REVIEW"
          statusTone="cobalt"
          title="Software Factory UX"
          summary="Collaborative PRD workspace, inline threads, and Mastra execution visibility."
          footerLeft={<StatusSignal tone="cobalt" label="2 open threads" />}
          footerRight={<StatusSignal tone="teal" label="PRD.md · verified" />}
        >
          <FlowNodeStrip
            nodes={[
              { label: 'PROB', state: 'completed' },
              { label: 'EXPL', state: 'completed' },
              { label: 'PRD', state: 'active' },
              { label: 'ARCH', state: 'pending' },
              { label: 'DOG', state: 'pending' },
              { label: 'DEL', state: 'pending' },
            ]}
          />
        </CadCard>

        <GlassPanel padding="md">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <StatusSignal tone="neutral" label="QUEUED" />
            <StatusSignal tone="cobalt" label="ACTIVE" />
            <StatusSignal tone="teal" label="MERGED" />
            <StatusSignal tone="amber" label="APPROVAL" />
            <StatusSignal tone="crimson" label="ANOMALY" />
          </div>
          <SegmentedControl
            ariaLabel="Execution view mode"
            value={segmentValue}
            onValueChange={setSegmentValue}
            options={[
              { value: 'timelines', label: 'TIMELINES' },
              { value: 'board', label: 'BOARD' },
            ]}
          />
        </GlassPanel>
      </div>

      <DataTable
        headerLeft="MILESTONE // SAMPLE"
        headerRight={<StatusSignal tone="teal" label="2 / 2 MERGED" />}
        rows={[
          {
            key: 'row-1',
            primary: '#501 Living CAD shell and tokens',
            secondary: <StatusSignal tone="teal" label="MERGED" />,
          },
          {
            key: 'row-2',
            primary: '#502 Board projections and triage',
            secondary: <StatusSignal tone="cobalt" label="RUNNING" />,
          },
        ]}
      />

      <ErrorNotice
        title="409 Revision Conflict"
        severity="warning"
        message="Document updated on disk since your last read."
      />

      <GlassPanel padding="md">
        <MarkdownText
          markdown={
            'The **command** gets the new behaviour. The issue leaves open where the rule goes, and I put it in the domain model.\n\n[Read the whole plan](https://github.com/NTCoding/living-architecture/issues/511)'
          }
        />
      </GlassPanel>

      <EmptyState
        title="No matching milestones"
        description="Epics without GitHub milestone tickets display this calm placeholder."
      />

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Living CAD Modal Primitive"
        description="Accessible Radix Dialog adhering to 5px geometry and calm motion."
      >
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setModalOpen(false)
            }}
          >
            Close
          </Button>
        </div>
      </Modal>
    </section>
  )
}
