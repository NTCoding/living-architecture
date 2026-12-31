import { planningMarkdownTokenizer } from './planning-markdown-tokenizer'

/** @riviere-role ui-state-hook */
export interface DocumentHeading {
  readonly level: number
  readonly title: string
}

/**
 * @riviere-role ui-state-hook
 * The headings a planning document holds, in the order it holds them. The outline reads them with
 * the tokenizer the draft is drawn from, so it cannot claim a heading the page does not draw. A
 * heading without any words has nothing to list.
 */
export function readDocumentHeadings(markdown: string | undefined): readonly DocumentHeading[] {
  if (markdown === undefined) {
    return []
  }
  const tokens = planningMarkdownTokenizer().parse(markdown, {})
  return tokens
    .flatMap((token, position) =>
      token.type === 'heading_open'
        ? [{ level: Number(token.tag.slice(1)), inline: tokens[position + 1]?.children ?? [] }]
        : [],
    )
    .map(({ level, inline }) => ({
      level,
      title: inline
        .map((part) => part.content)
        .join('')
        .trim(),
    }))
    .filter((heading) => heading.title.length > 0)
}
