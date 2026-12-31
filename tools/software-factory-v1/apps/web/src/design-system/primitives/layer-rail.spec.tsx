import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LayerRail } from './index'

describe('LayerRail', () => {
  it('shows the note of a disabled work layer instead of a button', () => {
    render(
      <LayerRail
        collapsed={false}
        workItems={[
          { id: 'epics', label: 'All Epics', count: 5, active: true, onSelect: vi.fn() },
          { id: 'workspace', label: 'Epic Workspace', disabled: true, disabledNote: 'NO EPICS' },
        ]}
        futureItems={[{ id: 'ideas', label: 'Ideas', disabled: true, disabledNote: 'SOON' }]}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Epic Workspace' })).toBeNull()
    expect(screen.getByText('NO EPICS')).toBeInTheDocument()
  })

  it('draws nothing while it is collapsed', () => {
    const view = render(<LayerRail collapsed workItems={[]} futureItems={[]} />)

    expect(view.container).toBeEmptyDOMElement()
  })
})
