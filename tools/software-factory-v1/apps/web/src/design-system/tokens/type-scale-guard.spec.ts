import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SOURCE_FOLDER = resolve('src')
const OWN_TEXT_SIZE = /text-\[\d+(?:\.\d+)?px\]/g
const CAPITALS_CLASS = /(?<=["'`\s:])uppercase(?=["'`\s])|text-transform:\s*uppercase/g

function pageFiles(): readonly string[] {
  return readdirSync(SOURCE_FOLDER, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.(?:ts|tsx|css)$/.test(file) && !/\.spec\.tsx?$/.test(file),
  )
}

function foundIn(text: string, forbidden: RegExp): readonly string[] {
  return Array.from(text.matchAll(forbidden), ([use]) => use)
}

function usesOf(forbidden: RegExp): readonly string[] {
  return pageFiles().flatMap((file) =>
    foundIn(readFileSync(join(SOURCE_FOLDER, file), 'utf8'), forbidden).map(
      (use) => `${file}: ${use}`,
    ),
  )
}

describe('the text on the pages', () => {
  it('has only the sizes that the design system defines', () => {
    expect(usesOf(OWN_TEXT_SIZE)).toStrictEqual([])
  })

  it('is never written in capitals', () => {
    expect(usesOf(CAPITALS_CLASS)).toStrictEqual([])
  })

  it('is searched in every file of the pages', () => {
    expect(pageFiles()).toContain(join('design-system', 'tokens', 'tokens.css'))
    expect(pageFiles()).toContain(join('features', 'epics-board', 'epic-card.tsx'))
  })

  it.each([
    { forbidden: OWN_TEXT_SIZE, example: 'className="text-[11px] font-bold"' },
    { forbidden: OWN_TEXT_SIZE, example: 'className="hover:text-[10.5px]"' },
    { forbidden: CAPITALS_CLASS, example: 'className="uppercase tracking-wide"' },
    { forbidden: CAPITALS_CLASS, example: "'font-bold uppercase'" },
    { forbidden: CAPITALS_CLASS, example: 'text-transform: uppercase;' },
  ])('would not miss $example', ({ forbidden, example }) => {
    expect(foundIn(example, forbidden)).toHaveLength(1)
  })
})
