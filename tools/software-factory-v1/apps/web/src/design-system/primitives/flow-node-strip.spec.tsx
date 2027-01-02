import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FlowNodeStrip } from './index'

describe('FlowNodeStrip', () => {
  it('is labelled “Workflow progress nodes” whatever state its nodes are in', () => {
    render(
      <div>
        <FlowNodeStrip
          nodes={[
            { label: 'PROB', state: 'completed' },
            { label: 'PRD', state: 'active' },
            { label: 'REV', state: 'needs-attention' },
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
