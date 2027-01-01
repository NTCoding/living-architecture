import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LoadingState, WorkingIndicator } from './index'

const REDUCED_MOTION_MARKER = '@media (prefers-reduced-motion: reduce)'
const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')

describe('WorkingIndicator', () => {
  it('shows its label beside the moving cube', () => {
    const view = render(<WorkingIndicator label="Writing the draft" />)

    expect(screen.getByText('Writing the draft')).toBeInTheDocument()
    expect(view.container.querySelector('.cad-work-cube-body')).not.toBeNull()
  })

  it('hides the cube from assistive technology', () => {
    render(<WorkingIndicator label="Writing the draft" />)

    expect(screen.getByTestId('working-figure')).toHaveAttribute('aria-hidden', 'true')
  })

  it('holds still when reduced motion is on', () => {
    const reducedMotion = TOKENS_CSS.slice(TOKENS_CSS.indexOf(REDUCED_MOTION_MARKER))

    expect(reducedMotion).toContain('.cad-work-cube-body')
  })
})

describe('LoadingState', () => {
  it('says what the page waits for', () => {
    render(<LoadingState label="Loading the epics" />)

    expect(screen.getByText('Loading the epics')).toBeVisible()
  })
})
