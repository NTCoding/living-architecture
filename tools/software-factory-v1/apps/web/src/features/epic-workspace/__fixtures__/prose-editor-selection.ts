import { MissingWorkspaceElementError } from './workspace-dom-fixtures'

export function proseEditorHost(): HTMLElement {
  const host = document.querySelector('.ProseMirror')
  if (host instanceof HTMLElement) {
    return host
  }
  throw new MissingWorkspaceElementError('the prose editor host')
}

export function selectFirstParagraphRange(start: number, end: number): void {
  const host = proseEditorHost()
  host.focus()
  const textNode = host.querySelector('p')?.firstChild
  if (!(textNode instanceof Text)) {
    throw new MissingWorkspaceElementError('the first paragraph text of the document')
  }
  const range = document.createRange()
  range.setStart(textNode, start)
  range.setEnd(textNode, end)
  const selection = window.getSelection()
  if (selection === null) {
    throw new MissingWorkspaceElementError('a document selection')
  }
  selection.removeAllRanges()
  selection.addRange(range)
  document.dispatchEvent(new Event('selectionchange'))
}
