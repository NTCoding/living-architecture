import {
  defaultMarkdownSerializer,
  MarkdownSerializer,
  type MarkdownSerializerState,
} from '@tiptap/pm/markdown'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import {
  parsePlanningMarkdown,
  planningDocumentOf,
  planningParagraphOf,
} from './planning-markdown-parser'
import { readsAsPlainText } from './planning-markdown-tokenizer'

type NodeWriter = (
  state: MarkdownSerializerState,
  node: ProseMirrorNode,
  parent: ProseMirrorNode,
  index: number,
) => void

const { nodes: standardNodes, marks: standardMarks } = defaultMarkdownSerializer

const SHORTEST_FENCE = '```'

const DELIMITER_BY_ALIGNMENT: Readonly<Record<string, string>> = {
  left: ':---',
  center: ':---:',
  right: '---:',
}

function fenceAround(code: string): string {
  const fences = code.match(/`{3,}/g) ?? []
  return fences.reduce(
    (fence, inner) => (inner.length < fence.length ? fence : `${inner}\``),
    SHORTEST_FENCE,
  )
}

function writeCodeBlock(state: MarkdownSerializerState, node: ProseMirrorNode): void {
  const fence = fenceAround(node.textContent)
  const language: unknown = node.attrs['language']
  state.write(language === null ? `${fence}\n` : `${fence}${String(language)}\n`)
  state.text(node.textContent, false)
  state.ensureNewLine()
  state.write(fence)
  state.closeBlock(node)
}

function writeOrderedList(state: MarkdownSerializerState, node: ProseMirrorNode): void {
  const start = Number(node.attrs['start'])
  const widestMarker = `${String(start + node.childCount - 1)}. `
  state.renderList(node, ' '.repeat(widestMarker.length), (index) => `${String(start + index)}. `)
}

function tableRowLine(cells: readonly string[]): string {
  return `| ${cells.join(' | ')} |`
}

function delimiterFor(cell: ProseMirrorNode): string {
  return DELIMITER_BY_ALIGNMENT[String(cell.attrs['alignment'])] ?? '---'
}

function createSerializer(textWriter: Readonly<Record<string, NodeWriter>>): MarkdownSerializer {
  const serializer: MarkdownSerializer = new MarkdownSerializer(
    {
      ...standardNodes,
      ...textWriter,
      codeBlock: writeCodeBlock,
      bulletList: (state, node) => {
        state.renderList(node, '  ', () => '- ')
      },
      orderedList: writeOrderedList,
      listItem: (state, node) => {
        state.renderContent(node)
      },
      horizontalRule: (state, node) => {
        state.write('---')
        state.closeBlock(node)
      },
      hardBreak: (state) => {
        state.write('\\\n')
      },
      table: (state, node) => {
        const lines = node.children.map((row) =>
          tableRowLine(
            row.children.map((cell) =>
              serializer
                .serialize(planningDocumentOf(planningParagraphOf(cell)))
                .replaceAll('|', String.raw`\|`),
            ),
          ),
        )
        const delimiters = tableRowLine((node.firstChild?.children ?? []).map(delimiterFor))
        for (const line of [...lines.slice(0, 1), delimiters, ...lines.slice(1)]) {
          state.ensureNewLine()
          state.write(line)
        }
        state.closeBlock(node)
      },
    },
    {
      ...standardMarks,
      italic: { open: '*', close: '*', mixable: true, expelEnclosingWhitespace: true },
      bold: { open: '**', close: '**', mixable: true, expelEnclosingWhitespace: true },
      strike: { open: '~~', close: '~~', mixable: true, expelEnclosingWhitespace: true },
    },
    { hardBreakNodeName: 'hardBreak' },
  )
  return serializer
}

const escapingSerializer = createSerializer({})

const plainSerializer = createSerializer({
  text: (state, node) => {
    state.text(node.textContent, !readsAsPlainText(node.textContent))
  },
})

/**
 * @riviere-role ui-state-hook
 * Writes one block the way a person would, and escapes every special character only when the
 * plain writing would read back as something else.
 */
export function serializePlanningBlock(block: ProseMirrorNode): string {
  const page = planningDocumentOf(block)
  const escaped = escapingSerializer.serialize(page, { tightLists: true })
  const plain = plainSerializer.serialize(page, { tightLists: true })
  return parsePlanningMarkdown(plain).eq(parsePlanningMarkdown(escaped)) ? plain : escaped
}
