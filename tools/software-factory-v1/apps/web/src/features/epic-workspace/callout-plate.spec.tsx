import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { CalloutPlateFrame } from './callout-plate'

const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')
const MOCKUP_CSS = readFileSync(resolve('src/design-system/tokens/comment-cad-mockups.css'), 'utf8')

function missingTokens(...snippets: readonly string[]): readonly string[] {
  return snippets.filter((snippet) => !TOKENS_CSS.includes(snippet))
}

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

describe('CalloutPlateFrame', () => {
  it('defines callout halo CSS rules solely inside design-system tokens.css', () => {
    expect(TOKENS_CSS).toContain('.cad-callout-halo {')
    expect(TOKENS_CSS).toContain('@keyframes cad-callout-arrive')
    expect(MOCKUP_CSS).not.toContain('.cad-callout-halo')
  })

  it('highlights the plate frame alongside its SVG leader when active', () => {
    const leader = renderStatefulPlate(true, false)
    const plate = screen.getByTestId('callout-plate')

    expect(plate).toHaveClass('cad-callout-halo-active')
    expect(plate).toHaveAttribute('data-comment-active', 'true')
    expect(leader).toHaveAttribute('stroke', 'var(--cad-blue)')
  })

  it('recesses the plate frame softening its SVG leader stroke when resolved', () => {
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

  it('applies arrival animation class supported by reduced-motion override in tokens.css', () => {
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

  it('grows the reply box to 8lh overflowing via internal scroll beyond max height', () => {
    expect(TOKENS_CSS).toContain('.cad-comment-composer {')
    expect(TOKENS_CSS).toContain('field-sizing: content;')
    expect(TOKENS_CSS).toContain('max-height: 8lh;')
  })

  it('gives the comment margin a plate seat beside the prose instead of a scroll seat of its own', () => {
    expect({
      missing: missingTokens(
        '--cad-margin-plate-w: 320px;',
        '--cad-margin-gap: 24px;',
        'calc(var(--cad-margin-plate-w) + var(--cad-margin-gap));',
        '.cad-comment-margin-column {',
        'width: var(--cad-margin-seat);',
        'padding-left: var(--cad-margin-gap);',
      ),
      scrollSeat: TOKENS_CSS.includes('.cad-margin-viewport {'),
    }).toStrictEqual({ missing: [], scrollSeat: false })
  })

  it('styles the scrollbar of the one scroll seat from tokens in both spellings', () => {
    expect(
      missingTokens(
        'color-scheme: light;',
        '--cad-scroll-w: 10px;',
        '--cad-scroll-thumb: #7a8ea8;',
        '--cad-scroll-thumb-active: #44566e;',
        '--cad-scroll-track: transparent;',
        'scrollbar-width: thin;',
        'scrollbar-color: var(--cad-scroll-thumb) var(--cad-scroll-track);',
        '::-webkit-scrollbar {',
        '::-webkit-scrollbar-track {',
        '::-webkit-scrollbar-corner {',
        '::-webkit-scrollbar-thumb {',
        '::-webkit-scrollbar-thumb:hover {',
        '::-webkit-scrollbar-thumb:active {',
        'border: 3px solid transparent;',
        'min-height: 32px;',
      ),
    ).toStrictEqual([])
  })
})
