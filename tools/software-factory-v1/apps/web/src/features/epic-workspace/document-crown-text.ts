/** @riviere-role ui-component */
export interface CrownDocumentText {
  readonly crownTitle: string
  readonly bodyMarkdown: string
  readonly extractedHeadingTitle: string | undefined
  readonly hadGeneratedNotice: boolean
}

const LEGACY_GENERATED_NOTICE_PATTERN = /^Written from your \d+ answers\.$/iu

function parseLeadingH1(line: string): string | undefined {
  if (!line.startsWith('# ') && !line.startsWith('#\t')) {
    return undefined
  }
  const heading = line.slice(1).trim()
  return heading.length > 0 ? heading : undefined
}

function stripLegacyNotice(lines: readonly string[]): {
  readonly bodyMarkdown: string
  readonly hadGeneratedNotice: boolean
} {
  const nextNonEmpty = lines.findIndex((line) => line.trim().length > 0)
  if (nextNonEmpty === -1) {
    return { bodyMarkdown: '', hadGeneratedNotice: false }
  }
  const line = lines[nextNonEmpty]
  if (line !== undefined && LEGACY_GENERATED_NOTICE_PATTERN.test(line.trim())) {
    return {
      bodyMarkdown: lines
        .slice(nextNonEmpty + 1)
        .join('\n')
        .trimStart(),
      hadGeneratedNotice: true,
    }
  }
  return { bodyMarkdown: lines.join('\n').trimStart(), hadGeneratedNotice: false }
}

/**
 * @riviere-role ui-component
 * Splits a planning document's leading `# Title` (and legacy `Written from your N answers.` line)
 * into the Option 3 Deep Navy Crown header while preserving the `# Title` when serialising edits.
 */
export function extractCrownDocumentText(
  markdown: string,
  fallbackTitle: string,
): CrownDocumentText {
  const lines = markdown.replaceAll('\r\n', '\n').split('\n')
  const firstNonEmpty = lines.findIndex((line) => line.trim().length > 0)
  const firstLine = firstNonEmpty === -1 ? undefined : lines[firstNonEmpty]
  if (firstLine === undefined) {
    return {
      crownTitle: fallbackTitle,
      bodyMarkdown: '',
      extractedHeadingTitle: undefined,
      hadGeneratedNotice: false,
    }
  }

  const extractedHeadingTitle = parseLeadingH1(firstLine.trim())
  const crownTitle = extractedHeadingTitle ?? fallbackTitle
  const afterTitle = extractedHeadingTitle === undefined ? lines : lines.slice(firstNonEmpty + 1)
  const { bodyMarkdown, hadGeneratedNotice } = stripLegacyNotice(afterTitle)
  return { crownTitle, bodyMarkdown, extractedHeadingTitle, hadGeneratedNotice }
}

/** @riviere-role ui-component */
export function serializeCrownDocumentText(
  bodyMarkdown: string,
  extractedHeadingTitle: string | undefined,
): string {
  if (
    extractedHeadingTitle === undefined ||
    parseLeadingH1(bodyMarkdown.trimStart()) !== undefined
  ) {
    return bodyMarkdown
  }
  const trimmedBody = bodyMarkdown.trimStart()
  return trimmedBody.length === 0
    ? `# ${extractedHeadingTitle}`
    : `# ${extractedHeadingTitle}\n\n${trimmedBody}`
}
