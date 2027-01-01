import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LIVING_CAD_TOKENS } from './living-cad-tokens'

const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')

describe('LIVING_CAD_TOKENS', () => {
  it.each(Object.entries(LIVING_CAD_TOKENS.cssVariables))(
    'holds the value of %s on the pages',
    (variable, value) => {
      expect(TOKENS_CSS).toContain(`  ${variable}: ${value.toLowerCase()};`)
    },
  )

  it('holds the sizes of the pages', () => {
    expect(TOKENS_CSS).toContain(`--cad-radius: ${String(LIVING_CAD_TOKENS.radiusPx)}px;`)
    expect(TOKENS_CSS).toContain(
      `--cad-margin-plate-w: ${String(LIVING_CAD_TOKENS.commentWidthPx)}px;`,
    )
    expect(TOKENS_CSS).toContain(
      `--cad-doc-measure: ${String(LIVING_CAD_TOKENS.proseMeasurePx)}px;`,
    )
  })
})
