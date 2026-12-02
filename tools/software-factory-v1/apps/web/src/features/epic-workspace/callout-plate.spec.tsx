import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { CalloutPlateFrame } from './callout-plate'

const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')
const MOCKUP_CSS = readFileSync(resolve('src/design-system/tokens/comment-cad-mockups.css'), 'utf8')

function renderPlate(children: ReactElement): void {
  render(
    <CalloutPlateFrame surface="thread" testId="callout-plate" active={false} resolved={false}>
      {children}
    </CalloutPlateFrame>,
  )
}

function renderStatefulPlate(active: boolean, resolved: boolean): SVGPolylineElement | null {
  const view = render(
    <CalloutPlateFrame surface="thread" testId="callout-plate" active={active} resolved={resolved}>
      <span>A thread</span>
    </CalloutPlateFrame>,
  )
  return view.container.querySelector('polyline')
}

describe('callout plate', () => {
  it('keeps the plate rules in the design system tokens that the margin and the mockup share', () => {
    expect(TOKENS_CSS).toContain('.cad-callout-halo {')
    expect(TOKENS_CSS).toContain('@keyframes cad-callout-arrive')
    expect(MOCKUP_CSS).not.toContain('.cad-callout-halo')
  })

  it('lights the plate and its drafting elbow while the thread is in focus', () => {
    const leader = renderStatefulPlate(true, false)
    const plate = screen.getByTestId('callout-plate')

    expect(plate).toHaveClass('cad-callout-halo-active')
    expect(plate).toHaveAttribute('data-comment-active', 'true')
    expect(leader).toHaveAttribute('stroke', 'var(--cad-blue)')
  })

  it('recesses a resolved plate and quiets its drafting elbow', () => {
    const leader = renderStatefulPlate(false, true)
    const plate = screen.getByTestId('callout-plate')

    expect(plate).toHaveClass('cad-callout-halo-recessed')
    expect(plate).not.toHaveClass('cad-callout-halo-active')
    expect(leader).toHaveAttribute('stroke', 'var(--cad-ink-3)')
  })

  it('leaves a plate that is neither in focus nor resolved unlit', () => {
    const leader = renderStatefulPlate(false, false)
    const plate = screen.getByTestId('callout-plate')

    expect(plate).toHaveClass('cad-callout-halo')
    expect(plate).not.toHaveClass('cad-callout-halo-active')
    expect(plate).not.toHaveClass('cad-callout-halo-recessed')
    expect(leader).toHaveAttribute('stroke', 'var(--cad-ink-2)')
  })

  it('marks the plate as arriving and settles it at once under reduced motion', () => {
    renderPlate(<span>A thread</span>)
    const reducedMotion = TOKENS_CSS.slice(TOKENS_CSS.indexOf('@media (prefers-reduced-motion'))

    expect(screen.getByTestId('callout-plate')).toHaveClass('cad-callout-arrive')
    expect(reducedMotion).toContain('.cad-callout-arrive')
  })
})

describe('comment surface tokens', () => {
  it('holds a posted message to four lines in its plate', () => {
    expect(TOKENS_CSS).toContain('.cad-comment-clamp-4 {')
    expect(TOKENS_CSS).toContain('-webkit-line-clamp: 4;')
  })

  it('wraps a word that is longer than the plate instead of running off it', () => {
    expect(TOKENS_CSS).toContain('.cad-comment-prose {')
    expect(TOKENS_CSS).toContain('overflow-wrap: anywhere;')
  })

  it('grows the reply box to eight lines and then scrolls inside it', () => {
    expect(TOKENS_CSS).toContain('.cad-comment-composer {')
    expect(TOKENS_CSS).toContain('field-sizing: content;')
    expect(TOKENS_CSS).toContain('max-height: 8lh;')
  })

  it('gives the comment margin the seat height the page shell hands it instead of a constant', () => {
    expect(TOKENS_CSS).toContain('.cad-margin-viewport {')
    expect(TOKENS_CSS).toContain('overflow-y: auto;')
    expect(TOKENS_CSS).toContain('flex: 1 1 auto;\n  min-height: 0;')
    expect(TOKENS_CSS).not.toContain('height: calc(100vh - 200px);')
  })
})
