import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export type FlowNodeState = 'completed' | 'active' | 'anomaly' | 'pending'

/** @riviere-role ui-design-system-primitive */
export interface FlowNodeItem {
  readonly label: string
  readonly state: FlowNodeState
}

/** @riviere-role ui-design-system-primitive */
export interface FlowNodeStripProps {
  readonly nodes: readonly FlowNodeItem[]
}

const NODE_COORDS = [12, 51, 90, 129, 168, 208] as const

function renderNodeCircle(cx: number, state: FlowNodeState, label: string): ReactElement {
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
  if (state === 'anomaly') {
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
    completed: 'text-[var(--cad-teal)] font-semibold',
    active: 'text-[var(--cad-blue)] font-semibold',
    anomaly: 'text-[var(--cad-crimson)] font-semibold',
    pending: 'text-[var(--cad-ink-3)]',
  }
  return colorMap[state]
}

/** @riviere-role ui-design-system-primitive */
export function FlowNodeStrip({ nodes }: Readonly<FlowNodeStripProps>): ReactElement {
  const visibleNodes = nodes.slice(0, NODE_COORDS.length)
  const lastActiveIndex = visibleNodes.findLastIndex((node) => node.state !== 'pending')
  const progressX = lastActiveIndex >= 0 ? (NODE_COORDS[lastActiveIndex] ?? 12) : 12
  const hasAnomaly = visibleNodes.some((node) => node.state === 'anomaly')
  const progressStroke = hasAnomaly ? 'var(--cad-crimson)' : 'var(--cad-blue)'

  return (
    <div className="mb-2">
      <svg
        className="mb-1 block h-[22px] w-full"
        viewBox="0 0 220 22"
        aria-label="Workflow progress nodes"
      >
        <line
          x1={12}
          y1={11}
          x2={208}
          y2={11}
          stroke="var(--cad-line)"
          strokeWidth={1.5}
          strokeDasharray="3 3"
        />
        {lastActiveIndex > 0 ? (
          <line x1={12} y1={11} x2={progressX} y2={11} stroke={progressStroke} strokeWidth={2.2} />
        ) : null}
        {visibleNodes.map((node, index) => {
          const cx = NODE_COORDS[index] ?? 12
          return renderNodeCircle(cx, node.state, node.label)
        })}
      </svg>
      <div className="flex justify-between font-[var(--cad-font-mono)] text-[9.5px]">
        {visibleNodes.map((node) => (
          <span key={node.label} className={getLabelColorClass(node.state)}>
            {node.label}
          </span>
        ))}
      </div>
    </div>
  )
}
