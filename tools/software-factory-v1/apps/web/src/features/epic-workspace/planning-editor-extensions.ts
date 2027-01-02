import Code from '@tiptap/extension-code'
import { goToNextCell, isInTable, tableEditing } from '@tiptap/pm/tables'
import {
  Mark,
  mergeAttributes,
  Node,
  type Editor,
  type Extensions,
  type KeyboardShortcutCommand,
} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { planningMarkdownTokenizer } from './planning-markdown-tokenizer'

const TABLE_ROLES: Readonly<Record<string, string>> = {
  table: 'table',
  tableRow: 'row',
  tableHeader: 'header_cell',
  tableCell: 'cell',
}

const SINGLE_LINE_CONTENT = '(text | image)*'

function isSafeAddress(address: string | null): boolean {
  return address !== null && planningMarkdownTokenizer().validateLink(address)
}

const planningLink = Mark.create({
  name: 'link',
  priority: 1000,
  inclusive: false,
  addAttributes() {
    return { href: { default: '' }, title: { default: null } }
  },
  parseHTML() {
    return [
      {
        tag: 'a[href]',
        getAttrs: (element) => (isSafeAddress(element.getAttribute('href')) ? null : false),
      },
    ]
  },
  renderHTML({ HTMLAttributes: attributes }) {
    return ['a', mergeAttributes(attributes, { target: '_blank', rel: 'noopener noreferrer' }), 0]
  },
})

const planningImage = Node.create({
  name: 'image',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return { src: { default: '' }, alt: { default: null }, title: { default: null } }
  },
  parseHTML() {
    return [
      {
        tag: 'img[src]',
        getAttrs: (element) => (isSafeAddress(element.getAttribute('src')) ? null : false),
      },
    ]
  },
  renderHTML({ HTMLAttributes: attributes }) {
    return ['img', attributes]
  },
})

const planningCode = Code.extend({ priority: 10, excludes: '' })

function cellAttributes() {
  return {
    colspan: { default: 1, rendered: false, parseHTML: () => 1 },
    rowspan: { default: 1, rendered: false, parseHTML: () => 1 },
    colwidth: { default: null, rendered: false, parseHTML: () => null },
    alignment: {
      default: null,
      parseHTML: (element: HTMLElement) => element.getAttribute('data-alignment'),
      renderHTML: (attributes: Readonly<Record<string, unknown>>) =>
        typeof attributes['alignment'] === 'string'
          ? { 'data-alignment': attributes['alignment'] }
          : {},
    },
  }
}

function moveBetweenCells(direction: 1 | -1): KeyboardShortcutCommand {
  return ({ editor }: { readonly editor: Editor }) => {
    if (!isInTable(editor.state)) {
      return false
    }
    goToNextCell(direction)(editor.state, (transaction) => {
      editor.view.dispatch(transaction)
    })
    return true
  }
}

const planningTable = Node.create({
  name: 'table',
  group: 'block',
  content: 'tableRow+',
  isolating: true,
  priority: 1000,
  extendNodeSchema(extension) {
    const tableRole = TABLE_ROLES[extension.name]
    return tableRole === undefined ? {} : { tableRole }
  },
  parseHTML() {
    return [{ tag: 'table' }]
  },
  renderHTML({ HTMLAttributes: attributes }) {
    return ['div', { class: 'cad-table-scroll' }, ['table', attributes, ['tbody', 0]]]
  },
  addKeyboardShortcuts() {
    return {
      Tab: moveBetweenCells(1),
      'Shift-Tab': moveBetweenCells(-1),
      Enter: moveBetweenCells(1),
      'Shift-Enter': moveBetweenCells(1),
      'Mod-Enter': moveBetweenCells(1),
    }
  },
  addProseMirrorPlugins() {
    return [tableEditing()]
  },
})

const planningTableRow = Node.create({
  name: 'tableRow',
  content: '(tableHeader | tableCell)*',
  parseHTML() {
    return [{ tag: 'tr' }]
  },
  renderHTML({ HTMLAttributes: attributes }) {
    return ['tr', attributes, 0]
  },
})

const planningTableHeader = Node.create({
  name: 'tableHeader',
  content: SINGLE_LINE_CONTENT,
  isolating: true,
  addAttributes: cellAttributes,
  parseHTML() {
    return [{ tag: 'th' }]
  },
  renderHTML({ HTMLAttributes: attributes }) {
    return ['th', attributes, 0]
  },
})

const planningTableCell = Node.create({
  name: 'tableCell',
  content: SINGLE_LINE_CONTENT,
  isolating: true,
  addAttributes: cellAttributes,
  parseHTML() {
    return [{ tag: 'td' }]
  },
  renderHTML({ HTMLAttributes: attributes }) {
    return ['td', attributes, 0]
  },
})

/** @riviere-role ui-state-hook */
export function planningEditorExtensions(): Extensions {
  return [
    StarterKit.configure({ code: false }),
    planningCode,
    planningLink,
    planningImage,
    planningTable,
    planningTableRow,
    planningTableHeader,
    planningTableCell,
  ]
}
