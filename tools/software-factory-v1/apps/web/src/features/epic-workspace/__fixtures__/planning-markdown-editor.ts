import { Editor } from '@tiptap/react'
import { onTestFinished } from 'vitest'
import { planningEditorExtensions } from '../planning-editor-extensions'
import { loadPlanningMarkdown } from '../planning-markdown'

export function openEditor(markdown: string): Editor {
  const editor = new Editor({
    extensions: planningEditorExtensions(),
    content: loadPlanningMarkdown(markdown).content,
  })
  onTestFinished(() => {
    editor.destroy()
  })
  return editor
}

export function writeAfter(markdown: string, edit: (editor: Editor) => void): string {
  const editor = openEditor(markdown)
  edit(editor)
  return loadPlanningMarkdown(markdown).write(editor.getJSON())
}

export function typeAfter(editor: Editor, passage: string, addition: string): void {
  const positions: number[] = []
  editor.state.doc.descendants((node, position) => {
    const index = node.isText ? node.textContent.indexOf(passage) : -1
    if (index !== -1) {
      positions.push(position + index + passage.length)
    }
  })
  editor.commands.insertContentAt(positions[0] ?? 0, addition)
}

export function pressKey(editor: Editor, key: string, shiftKey = false): void {
  editor.view.dom.dispatchEvent(
    new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }),
  )
}
