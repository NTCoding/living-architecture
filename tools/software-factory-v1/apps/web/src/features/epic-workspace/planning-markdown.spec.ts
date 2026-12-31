import { Editor, type JSONContent } from '@tiptap/react'
import { describe, expect, it } from 'vitest'
import { planningEditorExtensions } from './planning-editor-extensions'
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

function openEditor(markdown: string): Editor {
  return new Editor({
    extensions: planningEditorExtensions(),
    content: loadPlanningMarkdown(markdown).content,
  })
}

function writeAfter(markdown: string, edit: (editor: Editor) => void): string {
  const editor = openEditor(markdown)
  edit(editor)
  return loadPlanningMarkdown(markdown).write(editor.getJSON())
}

function typeAfter(editor: Editor, passage: string, addition: string): void {
  const positions: number[] = []
  editor.state.doc.descendants((node, position) => {
    const index = node.isText ? node.textContent.indexOf(passage) : -1
    if (index !== -1) {
      positions.push(position + index + passage.length)
    }
  })
  editor.commands.insertContentAt(positions[0] ?? 0, addition)
}

function pressKey(editor: Editor, key: string, shiftKey = false): void {
  editor.view.dom.dispatchEvent(
    new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }),
  )
}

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
})

describe('writing a changed block', () => {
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
  ])('writes %s back as it was', (_name, markdown) => {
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

describe('planningEditorExtensions', () => {
  const TABLE = '| A | B |\n| --- | --- |\n| 1 | 2 |'

  it.each(['Enter', 'Tab'])('moves to the next cell on %s', (key) => {
    const written = writeAfter(TABLE, (editor) => {
      editor.commands.setTextSelection(3)
      pressKey(editor, key)
      editor.commands.insertContent('next')
    })

    expect(written).toContain('| A | next |')
  })

  it('moves to the previous cell on Shift and Tab', () => {
    const written = writeAfter(TABLE, (editor) => {
      editor.commands.setTextSelection(6)
      pressKey(editor, 'Tab', true)
      editor.commands.insertContent('previous')
    })

    expect(written).toContain('| previous | B |')
  })

  it('starts a new paragraph on Enter outside a table', () => {
    const written = writeAfter('First', (editor) => {
      editor.commands.setTextSelection(6)
      pressKey(editor, 'Enter')
      editor.commands.insertContent('Second')
    })

    expect(written).toBe('First\n\nSecond')
  })

  it('drops the address of a pasted link that would run a script', () => {
    const written = writeAfter('First', (editor) => {
      editor.commands.setContent('<p><a href="javascript:alert(1)">click</a></p>')
    })

    expect(written).toBe('click')
  })

  it('drops a pasted image whose address would run a script', () => {
    const written = writeAfter('First', (editor) => {
      editor.commands.setContent('<p>kept<img src="javascript:alert(1)"></p>')
    })

    expect(written).toBe('kept')
  })

  it('reads a pasted table with its alignment', () => {
    const written = writeAfter('First', (editor) => {
      editor.commands.setContent(
        '<table><tr><th data-alignment="right">A</th></tr><tr><td data-alignment="right">1</td></tr></table>',
      )
    })

    expect(written).toBe('| A |\n| ---: |\n| 1 |')
  })

  it('opens a link in its own tab', () => {
    const link = openEditor('[guide](https://example.test/a)').view.dom.querySelector('a')

    expect(link?.getAttribute('target')).toBe('_blank')
  })
})
