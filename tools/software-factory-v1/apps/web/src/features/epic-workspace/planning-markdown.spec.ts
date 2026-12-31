import type { JSONContent } from '@tiptap/react'
import { describe, expect, it } from 'vitest'
import { typeAfter, writeAfter } from './__fixtures__/planning-markdown-editor'
import { loadPlanningMarkdown } from './planning-markdown'

const DRAFT = [
  '## Scope',
  'A paragraph wrapped',
  'over two lines with [the guide](https://example.test/a "Guide") and `code`.',
  '',
  '| Risk | Level |',
  '|------|:-----:|',
  '| Cost \\| time | **High** |',
  '',
  '* first',
  '  * nested',
  '* [ ] still to do',
  '',
  '',
  '***',
  '',
  'The end.',
  '',
].join('\n')

function rewriteEveryBlock(markdown: string): string {
  const content: JSONContent = loadPlanningMarkdown(markdown).content
  return loadPlanningMarkdown('').write(content)
}

describe('loadPlanningMarkdown', () => {
  it('writes an unedited document back exactly as it was', () => {
    expect(writeAfter(DRAFT, () => undefined)).toBe(DRAFT)
  })

  it('rewrites only the paragraph the person typed in', () => {
    expect(
      writeAfter(DRAFT, (editor) => {
        typeAfter(editor, 'The end', ' of it')
      }),
    ).toBe(DRAFT.replace('The end.', 'The end of it.'))
  })

  it('keeps the link and the code of a paragraph the person typed in', () => {
    expect(
      writeAfter('See [the guide](https://example.test/a) and `code`.\n', (editor) => {
        typeAfter(editor, 'and ', 'the ')
      }),
    ).toBe('See [the guide](https://example.test/a) and the `code`.\n')
  })

  it('keeps every row and column alignment of a table the person typed in', () => {
    expect(
      writeAfter(DRAFT, (editor) => {
        typeAfter(editor, 'High', 'er')
      }),
    ).toContain('| Risk | Level |\n| --- | :---: |\n| Cost \\| time | **Higher** |')
  })

  it('keeps the nesting and the task box of a list the person typed in', () => {
    expect(
      writeAfter(DRAFT, (editor) => {
        typeAfter(editor, 'nested', ' item')
      }),
    ).toContain('- first\n  - nested item\n- [ ] still to do')
  })

  it('separates a new paragraph from its neighbours with a blank line', () => {
    expect(
      writeAfter('First.\n\nLast.\n', (editor) => {
        editor.commands.insertContentAt(8, {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Between.' }],
        })
      }),
    ).toBe('First.\n\nBetween.\n\nLast.\n')
  })

  it('leaves an empty paragraph out of the document', () => {
    expect(
      writeAfter('First.\n\nLast.\n', (editor) => {
        editor.commands.insertContentAt(8, { type: 'paragraph' })
      }),
    ).toBe('First.\n\nLast.\n')
  })

  it('keeps the exact text of a block that moved', () => {
    const { content, write } = loadPlanningMarkdown('One __bold__.\n\nTwo.\n\nThree.\n')

    expect(write({ ...content, content: (content.content ?? []).toReversed() })).toBe(
      'Three.\n\nTwo.\n\nOne __bold__.\n',
    )
  })

  it('writes an empty document as empty text', () => {
    expect(writeAfter('', () => undefined)).toBe('')
  })

  it.each([
    ['a deep heading', '##### Fifth level'],
    ['a quote', '> Stay **deterministic**.'],
    ['a code sample', '```ts\nconst x = 1\n```'],
    ['a code sample that holds a fence', '````md\n```ts\nconst x = 1\n```\n````'],
    ['a numbered list that starts late', '9. nine\n10. ten'],
    ['a rule', '---'],
    ['a line break', 'One\\\ntwo'],
    ['struck text', '~~gone~~ *kept*'],
    ['a linked code word', '[`run`](https://example.test/run)'],
    ['a bare address', '<https://example.test/a_b>'],
    ['an image', '![The rail](https://example.test/rail.png)'],
    ['every table alignment', '| A | B | C |\n| :--- | ---: | --- |\n| 1 | 2 |  |'],
    ['a link definition', '[guide]: https://example.test/a'],
  ])('writes %s back unchanged when every block is rewritten', (_name, markdown) => {
    expect(rewriteEveryBlock(markdown)).toBe(markdown)
  })

  it('escapes a character only when it would read back as formatting', () => {
    expect(rewriteEveryBlock('snake_case and 2 \\* 3\n\n\\*starred\\*')).toBe(
      'snake_case and 2 * 3\n\n\\*starred\\*',
    )
  })

  it('escapes a sentence that would read back as a list', () => {
    expect(rewriteEveryBlock('1\\. January')).toBe('1\\. January')
  })
})
