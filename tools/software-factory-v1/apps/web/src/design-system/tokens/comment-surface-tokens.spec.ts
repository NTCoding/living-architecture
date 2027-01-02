import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')

function missingTokens(...snippets: readonly string[]): readonly string[] {
  return snippets.filter((snippet) => !TOKENS_CSS.includes(snippet))
}

describe('tokens.css comment surfaces', () => {
  it('defines the halo of a callout plate', () => {
    expect(TOKENS_CSS).toContain('.cad-callout-halo {')
  })

  it('defines the arrival animation of a callout plate', () => {
    expect(TOKENS_CSS).toContain('@keyframes cad-callout-arrive')
  })

  it('overrides the arrival animation for a reader who prefers reduced motion', () => {
    const reducedMotion = TOKENS_CSS.slice(TOKENS_CSS.indexOf('@media (prefers-reduced-motion'))

    expect(reducedMotion).toContain('.cad-callout-arrive')
  })

  it('cuts a posted message after four lines', () => {
    expect(TOKENS_CSS).toContain('.cad-comment-clamp-4 {')
    expect(TOKENS_CSS).toContain('-webkit-line-clamp: 4;')
  })

  it('wraps a word that is longer than the plate', () => {
    expect(TOKENS_CSS).toContain('.cad-comment-prose {')
    expect(TOKENS_CSS).toContain('overflow-wrap: anywhere;')
  })

  it('grows the reply box to at most eight lines', () => {
    expect(TOKENS_CSS).toContain('.cad-comment-composer {')
    expect(TOKENS_CSS).toContain('field-sizing: content;')
    expect(TOKENS_CSS).toContain('max-height: 8lh;')
  })

  it('seats the comment margin 24px beside the prose in a column of 320px', () => {
    expect(
      missingTokens(
        '--cad-margin-plate-w: 320px;',
        '--cad-margin-gap: 24px;',
        'calc(var(--cad-margin-plate-w) + var(--cad-margin-gap));',
        '.cad-comment-margin-column {',
        'width: var(--cad-margin-seat);',
        'padding-left: var(--cad-margin-gap);',
      ),
    ).toStrictEqual([])
  })

  it('defines no scroll viewport for the comment margin', () => {
    expect(TOKENS_CSS).not.toContain('.cad-margin-viewport {')
  })

  it('styles the scrollbar from tokens for Firefox as well as WebKit', () => {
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
