import MarkdownIt from 'markdown-it'
import { createElement, Fragment, type ReactElement } from 'react'

type MarkdownToken = ReturnType<MarkdownIt['parse']>[number]

const reader = new MarkdownIt('commonmark', { html: false }).enable(['table', 'strikethrough'])

/** @riviere-role ui-design-system-primitive */
export interface MarkdownTextProps {
  readonly markdown: string
}

function attributesOf(token: MarkdownToken): Readonly<Record<string, unknown>> {
  switch (token.type) {
    case 'link_open':
      return { href: token.attrGet('href'), target: '_blank', rel: 'noreferrer' }
    case 'ordered_list_open':
      return { start: Number(token.attrGet('start') ?? 1) }
    default:
      return {}
  }
}

function renderWithoutChildren(token: MarkdownToken, key: string): ReactElement {
  switch (token.type) {
    case 'inline':
      return <Fragment key={key}>{...renderTokens(token.children ?? [])}</Fragment>
    case 'softbreak':
      return <Fragment key={key}> </Fragment>
    case 'code_inline':
      return <code key={key}>{token.content}</code>
    case 'fence':
    case 'code_block':
      return (
        <pre key={key}>
          <code>{token.content}</code>
        </pre>
      )
    case 'hardbreak':
    case 'hr':
      return createElement(token.tag, { key })
    default:
      return <Fragment key={key}>{token.content}</Fragment>
  }
}

/** The tokens are a flat list, in which the opening and the closing token of a node share a level. */
function renderTokens(tokens: readonly MarkdownToken[]): readonly ReactElement[] {
  const level = tokens[0]?.level
  return tokens.flatMap((token, index) => {
    if (token.level !== level || token.nesting === -1) {
      return []
    }
    const key = `${token.type}-${String(index)}`
    if (token.nesting === 0) {
      return [renderWithoutChildren(token, key)]
    }
    const closing = tokens.findIndex(
      (candidate, position) =>
        position > index && candidate.level === level && candidate.nesting === -1,
    )
    const children = renderTokens(tokens.slice(index + 1, closing))
    const type = token.hidden ? Fragment : token.tag
    return [createElement(type, { key, ...attributesOf(token) }, ...children)]
  })
}

/** @riviere-role ui-design-system-primitive */
export function MarkdownText({ markdown }: Readonly<MarkdownTextProps>): ReactElement {
  return <div className="cad-markdown">{...renderTokens(reader.parse(markdown, {}))}</div>
}
