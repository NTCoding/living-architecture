import MarkdownIt from 'markdown-it'

/** @riviere-role ui-state-hook */
export type PlanningMarkdownToken = ReturnType<MarkdownIt['parse']>[number]

const planningTokenizer = new MarkdownIt('commonmark', { html: false })
  .enable(['table', 'strikethrough'])
  .disable('reference')

/** @riviere-role ui-state-hook */
export function planningMarkdownTokenizer(): MarkdownIt {
  return planningTokenizer
}

/** @riviere-role ui-state-hook */
export function readsAsPlainText(text: string): boolean {
  const inline = planningTokenizer.parseInline(text, {}).flatMap((token) => token.children ?? [])
  return (
    inline.every((token) => token.type === 'text') &&
    inline.map((token) => token.content).join('') === text
  )
}
