import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { WORKING_INDICATOR_VARIANTS, WorkingIndicator, type WorkingIndicatorVariant } from './index'

const ANIMATED_CLASS: Readonly<Record<WorkingIndicatorVariant, string>> = {
  orbit: 'cad-work-orbit-dot',
  conveyor: 'cad-work-conveyor-part',
  plotter: 'cad-work-plotter-line',
  cube: 'cad-work-cube-body',
  scan: 'cad-work-scan-head',
  'gear-train': 'cad-work-gear-large',
}

const REDUCED_MOTION_MARKER = '@media (prefers-reduced-motion: reduce)'
const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')

function readRules(css: string): ReadonlyMap<string, string> {
  const declarationsBySelector = css.split('}').flatMap((chunk) => {
    const openBrace = chunk.indexOf('{')
    if (openBrace < 0) {
      return []
    }
    return [[chunk.slice(0, openBrace).trim(), chunk.slice(openBrace + 1)] as const]
  })
  return new Map(declarationsBySelector)
}

const TOKENS_RULES = readRules(TOKENS_CSS)

function isDurationToken(token: string): boolean {
  return token.endsWith('s') && !Number.isNaN(Number(token.slice(0, -1)))
}

function animationSeconds(className: string): number {
  const declaration = TOKENS_RULES.get(`.${className}`)
    ?.split(';')
    .find((candidate) => candidate.trim().startsWith('animation:'))
  const duration = declaration?.split(/\s+/).find(isDurationToken)
  return duration === undefined ? 0 : Number(duration.slice(0, -1))
}

describe('WorkingIndicator', () => {
  it.each(WORKING_INDICATOR_VARIANTS)('shows its label beside the %s variant', (variant) => {
    render(<WorkingIndicator variant={variant} label="Writing the draft" />)

    expect(screen.getByText('Writing the draft')).toBeInTheDocument()
  })

  it.each(WORKING_INDICATOR_VARIANTS)('draws the moving part of the %s variant', (variant) => {
    const view = render(<WorkingIndicator variant={variant} label="Writing the draft" />)

    expect(view.container.querySelector(`.${ANIMATED_CLASS[variant]}`)).not.toBeNull()
  })

  it('falls back to the cube when no variant is chosen', () => {
    const view = render(<WorkingIndicator label="Writing the draft" />)

    expect(view.container.querySelector('.cad-work-cube-face')).not.toBeNull()
  })

  it('runs one cycle of every variant in 1s to 1.8s', () => {
    for (const variant of WORKING_INDICATOR_VARIANTS) {
      const seconds = animationSeconds(ANIMATED_CLASS[variant])

      expect(seconds).toBeGreaterThanOrEqual(1)
      expect(seconds).toBeLessThanOrEqual(1.8)
    }
  })

  it('holds a still frame for every variant when reduced motion is on', () => {
    const reducedMotion = TOKENS_CSS.slice(TOKENS_CSS.indexOf(REDUCED_MOTION_MARKER))

    expect(reducedMotion).toContain('animation: none')
    expect(reducedMotion.length).toBeGreaterThan(REDUCED_MOTION_MARKER.length)

    for (const variant of WORKING_INDICATOR_VARIANTS) {
      expect(reducedMotion).toContain(`.${ANIMATED_CLASS[variant]}`)
    }
  })
})
