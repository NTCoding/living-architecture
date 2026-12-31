import { MarkdownParser } from '@tiptap/pm/markdown'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { getSchema } from '@tiptap/react'
import { planningEditorExtensions } from './planning-editor-extensions'
import {
  planningMarkdownTokenizer,
  type PlanningMarkdownToken,
} from './planning-markdown-tokenizer'

const ALIGNMENT_PATTERN = /^text-align:(left|center|right)$/

function readAlignment(style: string | null): string | null {
  return style === null ? null : (ALIGNMENT_PATTERN.exec(style)?.[1] ?? null)
}

function readLanguage(fenceInfo: string): string | null {
  const language = fenceInfo.trim()
  return language.length === 0 ? null : language
}

const planningParser = new MarkdownParser(
  getSchema(planningEditorExtensions()),
  planningMarkdownTokenizer(),
  {
    blockquote: { block: 'blockquote' },
    paragraph: { block: 'paragraph' },
    list_item: { block: 'listItem' },
    bullet_list: { block: 'bulletList' },
    ordered_list: {
      block: 'orderedList',
      getAttrs: (token: PlanningMarkdownToken) => ({ start: Number(token.attrGet('start') ?? 1) }),
    },
    heading: {
      block: 'heading',
      getAttrs: (token: PlanningMarkdownToken) => ({ level: Number(token.tag.slice(1)) }),
    },
    code_block: { block: 'codeBlock', noCloseToken: true },
    fence: {
      block: 'codeBlock',
      getAttrs: (token: PlanningMarkdownToken) => ({ language: readLanguage(token.info) }),
      noCloseToken: true,
    },
    hr: { node: 'horizontalRule' },
    hardbreak: { node: 'hardBreak' },
    image: {
      node: 'image',
      getAttrs: (token: PlanningMarkdownToken) => ({
        src: token.attrGet('src'),
        alt: token.content,
        title: token.attrGet('title'),
      }),
    },
    table: { block: 'table' },
    thead: { ignore: true },
    tbody: { ignore: true },
    tr: { block: 'tableRow' },
    th: {
      block: 'tableHeader',
      getAttrs: (token: PlanningMarkdownToken) => ({
        alignment: readAlignment(token.attrGet('style')),
      }),
    },
    td: {
      block: 'tableCell',
      getAttrs: (token: PlanningMarkdownToken) => ({
        alignment: readAlignment(token.attrGet('style')),
      }),
    },
    em: { mark: 'italic' },
    strong: { mark: 'bold' },
    s: { mark: 'strike' },
    link: {
      mark: 'link',
      getAttrs: (token: PlanningMarkdownToken) => ({
        href: token.attrGet('href'),
        title: token.attrGet('title'),
      }),
    },
    code_inline: { mark: 'code', noCloseToken: true },
  },
)

/** @riviere-role ui-state-hook */
export function parsePlanningMarkdown(markdown: string): ProseMirrorNode {
  return planningParser.parse(markdown)
}

/** @riviere-role ui-state-hook */
export function restorePlanningContent(content: unknown): ProseMirrorNode {
  return planningParser.schema.nodeFromJSON(content)
}

/** @riviere-role ui-state-hook */
export function planningParagraphOf(textblock: ProseMirrorNode): ProseMirrorNode {
  return planningParser.schema.node('paragraph', null, textblock.content)
}

/** @riviere-role ui-state-hook */
export function planningDocumentOf(block: ProseMirrorNode): ProseMirrorNode {
  return planningParser.schema.node('doc', null, [block])
}
