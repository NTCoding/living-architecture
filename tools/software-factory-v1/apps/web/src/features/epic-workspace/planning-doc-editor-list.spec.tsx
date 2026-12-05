import type { PlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import { render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PlanningDocEditor } from './planning-doc-editor'

const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')
const PROSE_STYLESHEET_ID = 'prose-stylesheet-under-test'
const BULLET_MARKER_RULE = /\.cad-tiptap-editor \.ProseMirror ul \{\s*list-style-type: disc;\s*\}/
const NUMBER_MARKER_RULE = /\.cad-tiptap-editor \.ProseMirror ol \{\s*list-style-type: decimal;\s*\}/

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

function ignorePassageTops(): void {
  return undefined
}

function ignoreStartCommentThread(): void {
  return undefined
}

function renderProblemDefinition(): void {
  render(
    <PlanningDocEditor
      document={PROBLEM_DEFINITION}
      stageLabel="Stage 01 · Problem definition"
      syncState="synced"
      inlineThreads={[]}
      agentEdits={[]}
      selectedThreadId={undefined}
      saveState="saved"
      conflictMessage={undefined}
      expanded={false}
      notifyRequest={0}
      onNotifyAgent={ignorePassageTops}
      onPassageTopsChange={ignorePassageTops}
      onMarkDirty={ignorePassageTops}
      onSaveMarkdown={async () => true}
      onReloadLatest={async () => undefined}
      onStartCommentThread={ignoreStartCommentThread}
      onSelectThread={ignoreStartCommentThread}
      onAcknowledgeEdit={async () => undefined}
    />,
  )
}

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

describe('the draft prose list', () => {
  it('marks every item of the Where it appears list and hangs its indent on the marker', async () => {
    renderProblemDefinition()

    const items = await screen.findAllByRole('listitem')
    const list = screen.getByRole('list')
    const listStyle = window.getComputedStyle(list)

    expect({
      items: items.map((item) => item.textContent),
      marker: listStyle.listStyleType,
      markerPosition: listStyle.listStylePosition,
      hangingIndent: listStyle.paddingLeft,
    }).toStrictEqual({
      items: WHERE_IT_APPEARS_ITEMS,
      marker: 'disc',
      markerPosition: 'outside',
      hangingIndent: '22px',
    })
  })

  it('sets a paragraph that is not a list at the same left edge as its heading', async () => {
    renderProblemDefinition()

    const paragraph = await screen.findByText(VERDICT_PARAGRAPH)
    const heading = screen.getByRole('heading', { name: 'Where it appears' })

    expect(leftEdgeOf(paragraph)).toStrictEqual(leftEdgeOf(heading))
  })

  it('restores the marker the preflight strips from the prose stylesheet', () => {
    expect({
      bulletedList: BULLET_MARKER_RULE.test(TOKENS_CSS),
      orderedList: NUMBER_MARKER_RULE.test(TOKENS_CSS),
    }).toStrictEqual({ bulletedList: true, orderedList: true })
  })
})
