import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { JSONContent } from '@tiptap/react'
import { parsePlanningMarkdown, restorePlanningContent } from './planning-markdown-parser'
import { serializePlanningBlock } from './planning-markdown-serializer'
import { planningMarkdownTokenizer } from './planning-markdown-tokenizer'

const BLOCK_GAP = '\n\n'

interface LoadedBlock {
  readonly node: ProseMirrorNode
  readonly source: string
  readonly gapAfter: string
}

interface WrittenBlock {
  readonly source: string
  readonly loadedFrom?: LoadedBlock
}

/** @riviere-role ui-state-hook */
export interface LoadedPlanningMarkdown {
  readonly content: JSONContent
  readonly write: (editedContent: JSONContent) => string
}

function toEditorContent(node: ProseMirrorNode): JSONContent {
  return {
    type: node.type.name,
    attrs: node.attrs,
    marks: node.marks.map((mark) => ({ type: mark.type.name, attrs: mark.attrs })),
    ...(node.isText ? { text: node.textContent } : { content: node.children.map(toEditorContent) }),
  }
}

function readBlockStarts(markdown: string): readonly number[] {
  return planningMarkdownTokenizer()
    .parse(markdown, {})
    .flatMap((token) =>
      token.level === 0 && token.nesting !== -1 && token.map !== null ? [token.map[0]] : [],
    )
}

function readLoadedBlocks(markdown: string, page: ProseMirrorNode): readonly LoadedBlock[] {
  const lines = markdown.split('\n')
  const starts = readBlockStarts(markdown)
  return starts.map((start, position) => {
    const next = starts[position + 1] ?? lines.length
    const text = lines.slice(start, next).join('\n') + (next === lines.length ? '' : '\n')
    const source = text.trimEnd()
    return { node: page.child(position), source, gapAfter: text.slice(source.length) }
  })
}

function countUntouched(
  loaded: readonly LoadedBlock[],
  edited: readonly ProseMirrorNode[],
): number {
  const firstChange = edited.findIndex((node, position) => loaded[position]?.node.eq(node) !== true)
  return firstChange === -1 ? edited.length : firstChange
}

function keepLoaded(blocks: readonly LoadedBlock[]): readonly WrittenBlock[] {
  return blocks.map((block) => ({ source: block.source, loadedFrom: block }))
}

function writeChangedBlocks(
  loaded: readonly LoadedBlock[],
  edited: readonly ProseMirrorNode[],
): readonly WrittenBlock[] {
  const unclaimed = new Set(loaded)
  return edited.flatMap((node) => {
    const moved = [...unclaimed].find((block) => block.node.eq(node))
    if (moved !== undefined) {
      unclaimed.delete(moved)
      return keepLoaded([moved])
    }
    const source = serializePlanningBlock(node)
    return source.trim().length === 0 ? [] : [{ source }]
  })
}

function writeEditedBlocks(
  loaded: readonly LoadedBlock[],
  edited: readonly ProseMirrorNode[],
): readonly WrittenBlock[] {
  const before = countUntouched(loaded, edited)
  const loadedRest = loaded.slice(before)
  const editedRest = edited.slice(before)
  const after = countUntouched(loadedRest.toReversed(), editedRest.toReversed())
  return [
    ...keepLoaded(loaded.slice(0, before)),
    ...writeChangedBlocks(
      loadedRest.slice(0, loadedRest.length - after),
      editedRest.slice(0, editedRest.length - after),
    ),
    ...keepLoaded(loadedRest.slice(loadedRest.length - after)),
  ]
}

function gapBetween(
  block: WrittenBlock,
  next: WrittenBlock,
  loaded: readonly LoadedBlock[],
): string {
  if (block.loadedFrom === undefined || next.loadedFrom === undefined) {
    return BLOCK_GAP
  }
  const position = loaded.indexOf(block.loadedFrom)
  return loaded[position + 1] === next.loadedFrom ? block.loadedFrom.gapAfter : BLOCK_GAP
}

/**
 * @riviere-role ui-state-hook
 * Reads a planning document for the editor and remembers how each of its blocks was written. An
 * edit rewrites only the blocks it changed, so every other block keeps its exact text.
 */
export function loadPlanningMarkdown(markdown: string): LoadedPlanningMarkdown {
  const page = parsePlanningMarkdown(markdown)
  const loaded = readLoadedBlocks(markdown, page)
  const endOfDocument = loaded.slice(-1).map((block) => block.gapAfter)
  return {
    content: toEditorContent(page),
    write: (editedContent) => {
      const written = writeEditedBlocks(loaded, restorePlanningContent(editedContent).children)
      return written
        .flatMap((block, position) => {
          const next = written[position + 1]
          return [
            block.source,
            ...(next === undefined ? endOfDocument : [gapBetween(block, next, loaded)]),
          ]
        })
        .join('')
    },
  }
}
