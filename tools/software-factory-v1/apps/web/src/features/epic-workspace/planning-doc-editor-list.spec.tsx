import type { PlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import { screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { renderPlanningDocEditor } from './__fixtures__/planning-doc-editor-fixtures'

const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')
const PROSE_STYLESHEET_ID = 'prose-stylesheet-under-test'
const BULLET_MARKER_RULE = /\.cad-tiptap-editor \.ProseMirror ul \{\s*list-style-type: disc;\s*\}/
const NUMBER_MARKER_RULE =
  /\.cad-tiptap-editor \.ProseMirror ol \{\s*list-style-type: decimal;\s*\}/

const WHERE_IT_APPEARS_MARKDOWN = [
  '# DDD Expertise',
  '',
  '## Where it appears',
  '',
  '- In planning sessions with the agent.',
  '- In review of code the agent has produced.',
  '- In refactoring decisions, both what needs refactoring and whether a proposed refactor is the right one.',
  '',
  'The difficulty surfaces at the moments that require a verdict.',
].join('\n')

const PROBLEM_DEFINITION: PlanningDocumentSnapshot = {
  epicSlug: 'ddd-expertise',
  docType: 'problem-definition',
  title: 'DDD Expertise',
  markdown: WHERE_IT_APPEARS_MARKDOWN,
  revision: 'revision-ddd-expertise-1',
  status: 'draft',
  updatedAt: '2026-12-04T09:00:00.000Z',
}

const WHERE_IT_APPEARS_ITEMS = [
  'In planning sessions with the agent.',
  'In review of code the agent has produced.',
  'In refactoring decisions, both what needs refactoring and whether a proposed refactor is the right one.',
]

const VERDICT_PARAGRAPH = 'The difficulty surfaces at the moments that require a verdict.'

function leftEdgeOf(element: HTMLElement): readonly string[] {
  const style = window.getComputedStyle(element)
  return [style.paddingLeft, style.textIndent, style.marginLeft]
}

beforeAll(() => {
  const stylesheet = document.createElement('style')
  stylesheet.id = PROSE_STYLESHEET_ID
  stylesheet.textContent = TOKENS_CSS
  document.head.append(stylesheet)
})

afterAll(() => {
  document.getElementById(PROSE_STYLESHEET_ID)?.remove()
})

describe('PlanningDocEditor prose list', () => {
  it('draws one list item per bullet of the draft', async () => {
    renderPlanningDocEditor(PROBLEM_DEFINITION)

    const items = await screen.findAllByRole('listitem')

    expect(items.map((item) => item.textContent)).toStrictEqual(WHERE_IT_APPEARS_ITEMS)
  })

  it('marks the items of a bulleted list with a disc', async () => {
    renderPlanningDocEditor(PROBLEM_DEFINITION)

    const list = await screen.findByRole('list')

    expect(window.getComputedStyle(list).listStyleType).toBe('disc')
  })

  it('hangs the lines of a list item 22px to the right of its marker', async () => {
    renderPlanningDocEditor(PROBLEM_DEFINITION)

    const listStyle = window.getComputedStyle(await screen.findByRole('list'))

    expect(listStyle.listStylePosition).toBe('outside')
    expect(listStyle.paddingLeft).toBe('22px')
  })

  it('sets a paragraph that is not a list at the same left edge as its heading', async () => {
    renderPlanningDocEditor(PROBLEM_DEFINITION)

    const paragraph = await screen.findByText(VERDICT_PARAGRAPH)
    const heading = screen.getByRole('heading', { name: 'Where it appears' })

    expect(leftEdgeOf(paragraph)).toStrictEqual(leftEdgeOf(heading))
  })

  it('restores the disc that preflight strips from a bulleted list', () => {
    expect(TOKENS_CSS).toMatch(BULLET_MARKER_RULE)
  })

  it('restores the number that preflight strips from an ordered list', () => {
    expect(TOKENS_CSS).toMatch(NUMBER_MARKER_RULE)
  })
})
