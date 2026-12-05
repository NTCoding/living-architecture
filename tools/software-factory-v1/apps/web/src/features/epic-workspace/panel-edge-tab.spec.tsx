import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { PanelEdgeTab } from './panel-edge-tab'

const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')
const VERTICAL_TAB_RULE = /\.cad-panel-edge-tab \{\s*writing-mode: vertical-rl;/

describe('PanelEdgeTab', () => {
  it('stands a tab at the edge reading the name of the panel it opens', () => {
    render(<PanelEdgeTab panelLabel="Comments" onClick={vi.fn()} />)

    const tab = screen.getByRole('button', { name: 'Comments' })

    expect({
      expanded: tab.getAttribute('aria-expanded'),
      standsDownTheEdge: tab.classList.contains('cad-panel-edge-tab'),
      namesThePanel: tab.textContent,
    }).toStrictEqual({ expanded: 'false', standsDownTheEdge: true, namesThePanel: 'Comments' })
  })

  it('opens the panel when a reader picks the tab', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<PanelEdgeTab panelLabel="Stages" onClick={onClick} />)

    await user.click(screen.getByRole('button', { name: 'Stages' }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('sets the tab down the page in the design system stylesheet', () => {
    expect(VERTICAL_TAB_RULE.test(TOKENS_CSS)).toBe(true)
  })
})
