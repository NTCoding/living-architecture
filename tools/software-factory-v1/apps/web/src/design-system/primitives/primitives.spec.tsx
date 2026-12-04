import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LIVING_CAD_TOKENS } from '../tokens/living-cad-tokens'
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
  Modal,
  SegmentedControl,
  StatusSignal,
} from './index'

describe('living-cad design system primitives', () => {
  it('renders tokens, buttons, signals, cards, and flow node strip', async () => {
    const user = userEvent.setup()
    const onCardClick = vi.fn()
    render(
      <GlassPanel elevated padding="sm">
        <CadCard
          code="EP-15"
          statusLabel="PRD APPROVAL"
          statusTone="cobalt"
          title="Software Factory UX"
          summary="Flow-first interface"
          footerLeft="2 threads"
          footerRight="verified"
          onClick={onCardClick}
        >
          <FlowNodeStrip
            nodes={[
              { label: 'PROB', state: 'completed' },
              { label: 'PRD', state: 'active' },
              { label: 'REV', state: 'anomaly' },
              { label: 'HUM', state: 'pending' },
            ]}
          />
        </CadCard>
        <CadCard>Plain static card</CadCard>
        <FlowNodeStrip nodes={[{ label: 'IDLE', state: 'pending' }]} />
        <Button variant="primary" size="sm" disabled>
          Save
        </Button>
        <StatusSignal tone="teal" label="MERGED" />
      </GlassPanel>,
    )

    await user.click(screen.getByRole('button', { name: /EP-15/ }))

    expect(LIVING_CAD_TOKENS.radiusPx).toBe(5)
    expect(onCardClick).toHaveBeenCalledTimes(1)
    expect(screen.getAllByLabelText('Workflow progress nodes')).toHaveLength(2)
    expect(screen.getByText('Plain static card')).toBeInTheDocument()
  })

  it('renders command bar, ruler, layer rail, segmented control, table, and notices', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn()
    const onSegmentChange = vi.fn()
    const onReset = vi.fn()
    render(
      <div>
        <CommandBar
          statusPill={{
            label: 'SANDBOX',
            tooltip: 'Using disposable test data in .test-sandbox.',
            tone: 'amber',
          }}
          inboxUnreadCount={0}
          inboxActive
          onToggleRail={onToggle}
          onOpenInbox={onToggle}
          onResetDemoData={onReset}
        />
        <CoordinateRuler />
        <LayerRail collapsed workItems={[]} futureItems={[]} />
        <LayerRail
          collapsed={false}
          workItems={[
            { id: 'epics', label: 'All Epics', count: 5, active: true, onSelect: onToggle },
          ]}
          futureItems={[{ id: 'ideas', label: 'Ideas', disabled: true, disabledNote: 'SOON' }]}
        />
        <SegmentedControl
          ariaLabel="Grouping"
          options={[
            { value: 'a', label: '5 GROUPED' },
            { value: 'b', label: '10 STAGES' },
          ]}
          value="a"
          onValueChange={onSegmentChange}
        />
        <DataTable
          headerLeft="M1"
          rows={[
            { key: '1', primary: 'Ticket #501', secondary: 'Done' },
            { key: '2', primary: 'Ticket #502', onClick: onToggle },
          ]}
        />
        <ErrorNotice title="Offline" message="Check network" />
        <EmptyState title="Empty" description="Nothing queued" action={<Button>Retry</Button>} />
      </div>,
    )

    await user.click(screen.getByRole('button', { name: '10 STAGES' }))
    await user.click(screen.getByRole('button', { name: 'Ticket #502' }))

    expect(onSegmentChange).toHaveBeenCalledWith('b')
    expect(onToggle).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('SANDBOX')).toHaveAttribute(
      'title',
      'Using disposable test data in .test-sandbox.',
    )
  })

  it('renders a disabled work layer with the note that explains it', () => {
    render(
      <LayerRail
        collapsed={false}
        workItems={[
          { id: 'workspace', label: 'Epic Workspace', disabled: true, disabledNote: 'NO EPICS' },
        ]}
        futureItems={[]}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Epic Workspace' })).toBeNull()
    expect(screen.getByText('NO EPICS')).toBeInTheDocument()
  })

  it('renders accessible modal dialog primitive', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <Modal open title="Confirm Action" onOpenChange={onOpenChange}>
        <div>Modal body</div>
      </Modal>,
    )

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close modal' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
