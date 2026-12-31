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

describe('LIVING_CAD_TOKENS', () => {
  it('defines uniform 5px corner radius', () => {
    expect(LIVING_CAD_TOKENS.radiusPx).toBe(5)
  })
})

describe('CadCard', () => {
  it('renders an interactive card invoking onClick when pressed', async () => {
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
        />
      </GlassPanel>,
    )

    await user.click(screen.getByRole('button', { name: /EP-15/ }))

    expect(onCardClick).toHaveBeenCalledTimes(1)
  })

  it('renders static children without button role when onClick is omitted', () => {
    render(<CadCard>Plain static card</CadCard>)

    expect(screen.getByText('Plain static card')).toBeInTheDocument()
  })
})

describe('FlowNodeStrip', () => {
  it('renders an accessible progress strip across node states', () => {
    render(
      <div>
        <FlowNodeStrip
          nodes={[
            { label: 'PROB', state: 'completed' },
            { label: 'PRD', state: 'active' },
            { label: 'REV', state: 'anomaly' },
            { label: 'HUM', state: 'pending' },
          ]}
        />
        <FlowNodeStrip nodes={[{ label: 'IDLE', state: 'pending' }]} />
      </div>,
    )

    expect(screen.getAllByLabelText('Workflow progress nodes')).toHaveLength(2)
  })

  it('draws every node above the middle of its own label', () => {
    render(
      <FlowNodeStrip
        nodes={[
          { label: 'PROB', state: 'completed' },
          { label: 'PRD', state: 'pending' },
        ]}
      />,
    )

    const nodes = Array.from(
      screen.getByLabelText('Workflow progress nodes').querySelectorAll('circle'),
    )

    expect(nodes.map((node) => node.getAttribute('cx'))).toStrictEqual(['25%', '75%'])
    expect(screen.getByText('PROB').className).toContain('flex-1 basis-0 text-center')
  })
})

describe('Button', () => {
  it('renders disabled primary button markup', () => {
    render(
      <Button variant="primary" size="sm" disabled>
        Save
      </Button>,
    )

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })
})

describe('StatusSignal', () => {
  it('renders the signal label text', () => {
    render(<StatusSignal tone="teal" label="MERGED" />)

    expect(screen.getByText('MERGED')).toBeInTheDocument()
  })
})

describe('CommandBar', () => {
  it('renders runtime status pill tooltip alongside coordinate ruler', () => {
    const onToggle = vi.fn()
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
      </div>,
    )

    expect(screen.getByText('SANDBOX')).toHaveAttribute(
      'title',
      'Using disposable test data in .test-sandbox.',
    )
  })
})

describe('LayerRail', () => {
  it('renders a disabled work layer note instead of an interactive button', () => {
    const onToggle = vi.fn()
    render(
      <div>
        <LayerRail collapsed workItems={[]} futureItems={[]} />
        <LayerRail
          collapsed={false}
          workItems={[
            { id: 'epics', label: 'All Epics', count: 5, active: true, onSelect: onToggle },
            { id: 'workspace', label: 'Epic Workspace', disabled: true, disabledNote: 'NO EPICS' },
          ]}
          futureItems={[{ id: 'ideas', label: 'Ideas', disabled: true, disabledNote: 'SOON' }]}
        />
      </div>,
    )

    expect(screen.queryByRole('button', { name: 'Epic Workspace' })).toBeNull()
    expect(screen.getByText('NO EPICS')).toBeInTheDocument()
  })
})

describe('SegmentedControl', () => {
  it('invokes onValueChange with the clicked segment value', async () => {
    const user = userEvent.setup()
    const onSegmentChange = vi.fn()
    render(
      <SegmentedControl
        ariaLabel="Grouping"
        options={[
          { value: 'a', label: '5 GROUPED' },
          { value: 'b', label: '10 STAGES' },
        ]}
        value="a"
        onValueChange={onSegmentChange}
      />,
    )

    await user.click(screen.getByRole('button', { name: '10 STAGES' }))

    expect(onSegmentChange).toHaveBeenCalledWith('b')
  })
})

describe('DataTable', () => {
  it('invokes row onClick handler for interactive rows', async () => {
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    render(
      <DataTable
        headerLeft="M1"
        rows={[
          { key: '1', primary: 'Ticket #501', secondary: 'Done' },
          { key: '2', primary: 'Ticket #502', onClick: onRowClick },
        ]}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Ticket #502' }))

    expect(onRowClick).toHaveBeenCalledTimes(1)
  })
})

describe('ErrorNotice', () => {
  it('renders an alert banner with title alongside message', () => {
    render(<ErrorNotice title="Offline" message="Check network" />)

    expect(screen.getByRole('alert')).toBeInTheDocument()
  })
})

describe('EmptyState', () => {
  it('renders heading, description, action slot', () => {
    render(
      <EmptyState title="Empty" description="Nothing queued" action={<Button>Retry</Button>} />,
    )

    expect(screen.getByText('Nothing queued')).toBeInTheDocument()
  })
})

describe('Modal', () => {
  it('renders accessible dialog calling onOpenChange false on close button press', async () => {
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
