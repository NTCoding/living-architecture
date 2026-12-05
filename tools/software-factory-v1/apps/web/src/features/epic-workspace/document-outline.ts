import { parseHeadingLine } from './markdown-codec'

const CODE_FENCE_MARKER = '```'

/** @riviere-role ui-state-hook */
export interface DocumentHeading {
  readonly level: number
  readonly title: string
}

interface HeadingScan {
  readonly insideCodeFence: boolean
  readonly headings: readonly DocumentHeading[]
}

function scanHeadingLine(scan: HeadingScan, line: string): HeadingScan {
  const trimmed = line.trim()
  if (trimmed.startsWith(CODE_FENCE_MARKER)) {
    return { insideCodeFence: !scan.insideCodeFence, headings: scan.headings }
  }
  const heading = scan.insideCodeFence ? undefined : parseHeadingLine(trimmed)
  if (heading === undefined) {
    return scan
  }
  return {
    insideCodeFence: scan.insideCodeFence,
    headings: [...scan.headings, { level: heading.level, title: heading.text }],
  }
}

/**
 * @riviere-role ui-state-hook
 * The headings a planning document holds, in the order it holds them. The draft is drawn through
 * the markdown codec, so the outline reads its headings with the codec's own heading grammar and
 * cannot claim a heading the page does not draw.
 */
export function readDocumentHeadings(markdown: string | undefined): readonly DocumentHeading[] {
  if (markdown === undefined) {
    return []
  }
  const scan = markdown
    .split('\n')
    .reduce<HeadingScan>(scanHeadingLine, { insideCodeFence: false, headings: [] })
  return scan.headings
}
