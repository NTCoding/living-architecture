import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export type FlowNodeState = 'completed' | 'active' | 'needs-attention' | 'pending'

/** @riviere-role ui-design-system-primitive */
export interface FlowNodeItem {
  readonly label: string
  readonly state: FlowNodeState
}

/** @riviere-role ui-design-system-primitive */
export interface FlowNodeStripProps {
  readonly nodes: readonly FlowNodeItem[]
}

const MOST_NODES = 6

function centreOfColumn(index: number, columnCount: number): string {
  return `${String(((index + 0.5) / columnCount) * 100)}%`
}

function renderNodeCircle(cx: string, state: FlowNodeState, label: string): ReactElement {
  if (state === 'completed') {
    return <circle key={label} cx={cx} cy={11} r={4.5} fill="var(--cad-teal)" />
  }
  if (state === 'active') {
    return (
      <g key={label}>
        <circle cx={cx} cy={11} r={6} fill="none" stroke="var(--cad-blue)" strokeWidth={1.5} />
        <circle cx={cx} cy={11} r={3.5} fill="var(--cad-blue)" />
      </g>
    )
  }
  if (state === 'needs-attention') {
    return (
      <g key={label}>
        <circle cx={cx} cy={11} r={6} fill="none" stroke="var(--cad-crimson)" strokeWidth={1.5} />
        <circle cx={cx} cy={11} r={3.5} fill="var(--cad-crimson)" />
      </g>
    )
  }
  return (
    <circle
      key={label}
      cx={cx}
      cy={11}
      r={4}
      fill="#FFFFFF"
      stroke="var(--cad-ink-3)"
      strokeWidth={1.5}
    />
  )
}

function getLabelColorClass(state: FlowNodeState): string {
  const colorMap: Readonly<Record<FlowNodeState, string>> = {
    completed: 'text-[var(--cad-teal-ink)] font-semibold',
    active: 'text-[var(--cad-blue-ink)] font-semibold',
    'needs-attention': 'text-[var(--cad-crimson-ink)] font-semibold',
    pending: 'text-[var(--cad-ink-2)]',
  }
  return colorMap[state]
}

function isCurrent(state: FlowNodeState): boolean {
  return state === 'active' || state === 'needs-attention'
}

/** @riviere-role ui-design-system-primitive */
export function FlowNodeStrip({ nodes }: Readonly<FlowNodeStripProps>): ReactElement {
  const visibleNodes = nodes.slice(0, MOST_NODES)
  const centres = visibleNodes.map((_, index) => centreOfColumn(index, visibleNodes.length))
  const lastActiveIndex = visibleNodes.findLastIndex((node) => node.state !== 'pending')
  const needsAttention = visibleNodes.some((node) => node.state === 'needs-attention')
  const progressStroke = needsAttention ? 'var(--cad-crimson)' : 'var(--cad-blue)'

  return (
    <div className="mb-2">
      <svg className="mb-1 block h-[22px] w-full" aria-label="Workflow progress nodes">
        <line
          x1={centres[0]}
          y1={11}
          x2={centres.at(-1)}
          y2={11}
          stroke="var(--cad-line)"
          strokeWidth={1.5}
          strokeDasharray="3 3"
        />
        {lastActiveIndex > 0 ? (
          <line
            x1={centres[0]}
            y1={11}
            x2={centres[lastActiveIndex]}
            y2={11}
            stroke={progressStroke}
            strokeWidth={2.2}
          />
        ) : null}
        {visibleNodes.map((node, index) =>
          renderNodeCircle(centreOfColumn(index, visibleNodes.length), node.state, node.label),
        )}
      </svg>
      <div className="flex font-mono text-[10.5px]">
        {visibleNodes.map((node) => (
          <span
            key={node.label}
            aria-current={isCurrent(node.state) ? 'step' : undefined}
            className={`flex-1 basis-0 text-center ${getLabelColorClass(node.state)}`}
          >
            {node.label}
          </span>
        ))}
      </div>
    </div>
  )
}
