import { describe, expect, it } from 'vitest'
import { openEditor, pressKey, writeAfter } from './__fixtures__/planning-markdown-editor'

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

  it('keeps the alignment of a pasted table', () => {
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
