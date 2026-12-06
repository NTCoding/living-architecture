/** @riviere-role ui-state-hook */
export function markdownToHtml(markdown: string): string {
  const normalized = markdown.replaceAll('\r\n', '\n')
  if (normalized.trim().length === 0) {
    return '<p></p>'
  }
  const lines = normalized.split('\n')
  const blocks = collectBlocks(lines, 0, [])
  return blocks.join('')
}

/** @riviere-role ui-state-hook */
export function htmlToMarkdown(html: string): string {
  if (html.trim().length === 0) {
    return ''
  }

  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')
  const blocks = serializeBlockChildren(doc.body)
  return blocks
    .map((block) => block.trimEnd())
    .filter((block) => block.length > 0)
    .join('\n\n')
}

interface BlockConsumeResult {
  readonly html: string
  readonly nextIndex: number
}

function collectBlocks(
  lines: readonly string[],
  index: number,
  accumulated: readonly string[],
): readonly string[] {
  const line = lines.at(index)
  if (line === undefined) {
    return accumulated
  }
  const trimmed = line.trim()
  if (trimmed.length === 0) {
    return collectBlocks(lines, index + 1, accumulated)
  }
  const block = consumeNextBlock(lines, index, trimmed)
  return collectBlocks(lines, block.nextIndex, [...accumulated, block.html])
}

function consumeNextBlock(
  lines: readonly string[],
  index: number,
  trimmed: string,
): BlockConsumeResult {
  if (trimmed.startsWith('```')) {
    return consumeCodeFence(lines, index)
  }
  const heading = parseHeadingLine(trimmed)
  if (heading !== undefined) {
    return {
      html: `<h${String(heading.level)}>${renderInlineMarkdown(heading.text)}</h${String(heading.level)}>`,
      nextIndex: index + 1,
    }
  }
  if (trimmed.startsWith('>')) {
    return consumeBlockquote(lines, index)
  }
  if (isBulletLine(trimmed)) {
    return consumeList(lines, index, false)
  }
  if (parseOrderedLineText(trimmed) !== undefined) {
    return consumeList(lines, index, true)
  }
  return consumeParagraph(lines, index)
}

// The delivery plan nests a milestone as a third level heading and each of its deliverables one
// level deeper, so level four is a heading the page writes and reads back, not body text.
const MAX_HEADING_LEVEL = 4

function countHeadingHashes(trimmed: string, count: number): number {
  if (count >= MAX_HEADING_LEVEL || trimmed.at(count) !== '#') {
    return count
  }
  return countHeadingHashes(trimmed, count + 1)
}

/** @riviere-role ui-state-hook */
export interface MarkdownHeadingLine {
  readonly level: number
  readonly text: string
}

/** @riviere-role ui-state-hook */
export function parseHeadingLine(trimmed: string): MarkdownHeadingLine | undefined {
  const level = countHeadingHashes(trimmed, 0)
  if (level === 0 || trimmed.at(level) !== ' ') {
    return undefined
  }
  return { level, text: trimmed.slice(level + 1).trimStart() }
}

function isBulletLine(trimmed: string): boolean {
  return trimmed.startsWith('- ') || trimmed.startsWith('* ')
}

function parseOrderedLineText(trimmed: string): string | undefined {
  const dotIndex = trimmed.indexOf('. ')
  if (dotIndex <= 0) {
    return undefined
  }
  const prefix = trimmed.slice(0, dotIndex)
  for (const ch of prefix) {
    if (ch < '0' || ch > '9') {
      return undefined
    }
  }
  return trimmed.slice(dotIndex + 2)
}

function consumeCodeFence(lines: readonly string[], startIndex: number): BlockConsumeResult {
  const opening = lines.at(startIndex)
  const language = opening === undefined ? '' : opening.trim().slice(3).trim()
  const rest = lines.slice(startIndex + 1)
  const closeOffset = rest.findIndex((line) => line.trim().startsWith('```'))
  const codeLines = closeOffset === -1 ? rest : rest.slice(0, closeOffset)
  const nextIndex = closeOffset === -1 ? lines.length : startIndex + 1 + closeOffset + 1
  const langAttr = language.length > 0 ? ` class="language-${escapeHtml(language)}"` : ''
  return {
    html: `<pre><code${langAttr}>${escapeHtml(codeLines.join('\n'))}</code></pre>`,
    nextIndex,
  }
}

function takeWhileLines(
  lines: readonly string[],
  startIndex: number,
  predicate: (trimmed: string) => boolean,
): { readonly matched: readonly string[]; readonly nextIndex: number } {
  const rest = lines.slice(startIndex)
  const stopOffset = rest.findIndex((line) => !predicate(line.trim()))
  const matched = stopOffset === -1 ? rest : rest.slice(0, stopOffset)
  const nextIndex = stopOffset === -1 ? lines.length : startIndex + stopOffset
  return { matched, nextIndex }
}

function consumeBlockquote(lines: readonly string[], startIndex: number): BlockConsumeResult {
  const { matched, nextIndex } = takeWhileLines(lines, startIndex, (trimmed) =>
    trimmed.startsWith('>'),
  )
  const quoteText = matched
    .map((line) => {
      const trimmed = line.trim()
      return trimmed.startsWith('> ') ? trimmed.slice(2) : trimmed.slice(1)
    })
    .join(' ')

  return {
    html: `<blockquote><p>${renderInlineMarkdown(quoteText)}</p></blockquote>`,
    nextIndex,
  }
}

function readListLineText(trimmed: string, ordered: boolean): string | undefined {
  if (ordered) {
    return parseOrderedLineText(trimmed)
  }
  if (isBulletLine(trimmed)) {
    return trimmed.slice(2)
  }
  return undefined
}

function consumeList(
  lines: readonly string[],
  startIndex: number,
  ordered: boolean,
): BlockConsumeResult {
  const { matched, nextIndex } = takeWhileLines(
    lines,
    startIndex,
    (trimmed) => readListLineText(trimmed, ordered) !== undefined,
  )
  const items = matched
    .map((line) => readListLineText(line.trim(), ordered))
    .filter((text): text is string => text !== undefined)
    .map((text) => `<li><p>${renderInlineMarkdown(text)}</p></li>`)
  const tag = ordered ? 'ol' : 'ul'
  return {
    html: `<${tag}>${items.join('')}</${tag}>`,
    nextIndex,
  }
}

function consumeParagraph(lines: readonly string[], startIndex: number): BlockConsumeResult {
  const { matched, nextIndex } = takeWhileLines(
    lines,
    startIndex,
    (trimmed) => !isParagraphBoundary(trimmed),
  )
  const body = matched.map((line) => line.trim()).join(' ')
  return {
    html: `<p>${renderInlineMarkdown(body)}</p>`,
    nextIndex,
  }
}

function isParagraphBoundary(trimmed: string): boolean {
  return (
    trimmed.length === 0 ||
    parseHeadingLine(trimmed) !== undefined ||
    trimmed.startsWith('```') ||
    trimmed.startsWith('>') ||
    isBulletLine(trimmed) ||
    parseOrderedLineText(trimmed) !== undefined
  )
}

function renderInlineMarkdown(text: string): string {
  const codeSegments: string[] = []
  const withCodePlaceholders = extractInlineSegments(text, 0, '`', '`', (code) => {
    const token = `__CODE_SEGMENT_${String(codeSegments.length)}__`
    codeSegments.push(`<code>${escapeHtml(code)}</code>`)
    return token
  })

  const escaped = escapeHtml(withCodePlaceholders)
  const withBold = extractInlineSegments(
    escaped,
    0,
    '**',
    '**',
    (inner) => `<strong>${inner}</strong>`,
  )
  const withItalic = extractInlineSegments(withBold, 0, '*', '*', (inner) => `<em>${inner}</em>`)
  const withLinks = replaceMarkdownLinks(withItalic, 0)

  return codeSegments.reduce(
    (acc, segment, idx) => acc.replaceAll(`__CODE_SEGMENT_${String(idx)}__`, segment),
    withLinks,
  )
}

function extractInlineSegments(
  input: string,
  cursor: number,
  openDelim: string,
  closeDelim: string,
  format: (inner: string) => string,
): string {
  if (cursor >= input.length) {
    return ''
  }
  const openIdx = input.indexOf(openDelim, cursor)
  if (openIdx === -1) {
    return input.slice(cursor)
  }
  const contentStart = openIdx + openDelim.length
  const closeIdx = input.indexOf(closeDelim, contentStart)
  if (closeIdx === -1) {
    return input.slice(cursor)
  }
  const inner = input.slice(contentStart, closeIdx)
  const rest = extractInlineSegments(
    input,
    closeIdx + closeDelim.length,
    openDelim,
    closeDelim,
    format,
  )
  return input.slice(cursor, openIdx) + format(inner) + rest
}

function replaceMarkdownLinks(input: string, cursor: number): string {
  if (cursor >= input.length) {
    return ''
  }
  const openBracket = input.indexOf('[', cursor)
  if (openBracket === -1) {
    return input.slice(cursor)
  }
  const closeBracket = input.indexOf('](', openBracket + 1)
  if (closeBracket === -1) {
    return input.slice(cursor)
  }
  const closeParen = input.indexOf(')', closeBracket + 2)
  if (closeParen === -1) {
    return input.slice(cursor)
  }
  const label = input.slice(openBracket + 1, closeBracket)
  const href = input.slice(closeBracket + 2, closeParen)
  const rest = replaceMarkdownLinks(input, closeParen + 1)
  return `${input.slice(cursor, openBracket)}<a href="${href}">${label}</a>${rest}`
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function serializeBlockChildren(container: HTMLElement): string[] {
  const blocks: string[] = []
  for (const node of Array.from(container.childNodes)) {
    const block = serializeBlockNode(node)
    if (block.length > 0) {
      blocks.push(block)
    }
  }
  return blocks
}

const HEADING_PREFIX: Readonly<Record<string, string>> = {
  h1: '# ',
  h2: '## ',
  h3: '### ',
  h4: '#### ',
}

function readNodeText(node: Node): string {
  const text = node.textContent
  if (text === null) {
    return ''
  }
  return text
}

function serializeBlockNode(node: ChildNode): string {
  if (node.nodeType === 3) {
    return readNodeText(node).trim()
  }
  if (!(node instanceof HTMLElement)) {
    return ''
  }

  const tag = node.tagName.toLowerCase()
  const headingPrefix = HEADING_PREFIX[tag]
  if (headingPrefix !== undefined) {
    return `${headingPrefix}${serializeInlineChildren(node).trim()}`
  }
  if (tag === 'p') {
    return serializeInlineChildren(node).trim()
  }
  if (tag === 'blockquote') {
    return serializeBlockquote(node)
  }
  if (tag === 'ul') {
    return serializeListItems(node, false)
  }
  if (tag === 'ol') {
    return serializeListItems(node, true)
  }
  if (tag === 'pre') {
    return serializeCodeBlock(node)
  }
  return serializeInlineChildren(node).trim()
}

function serializeBlockquote(node: HTMLElement): string {
  const inner = serializeBlockChildren(node).join('\n')
  return inner
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n')
}

function extractCodeLanguage(className: string): string {
  const langPrefix = 'language-'
  const langIdx = className.indexOf(langPrefix)
  if (langIdx === -1) {
    return ''
  }
  const firstToken = className
    .slice(langIdx + langPrefix.length)
    .split(' ')
    .at(0)
  if (firstToken === undefined) {
    return ''
  }
  return firstToken
}

function serializeCodeBlock(node: HTMLElement): string {
  const codeEl = node.querySelector('code')
  const lang = codeEl === null ? '' : extractCodeLanguage(codeEl.className)
  const sourceNode = codeEl ?? node
  const raw = readNodeText(sourceNode).replace(/\n$/, '')
  return `\`\`\`${lang}\n${raw}\n\`\`\``
}

function serializeListItems(listNode: HTMLElement, ordered: boolean): string {
  const items = Array.from(listNode.children).filter(
    (child) => child.tagName.toLowerCase() === 'li',
  )
  return items
    .map((item, idx) => {
      const marker = ordered ? `${String(idx + 1)}. ` : '- '
      const content = item instanceof HTMLElement ? serializeInlineChildren(item).trim() : ''
      return `${marker}${content}`
    })
    .join('\n')
}

function serializeElementTag(element: HTMLElement, tag: string): string | undefined {
  if (tag === 'strong' || tag === 'b') {
    return `**${serializeInlineChildren(element)}**`
  }
  if (tag === 'em' || tag === 'i') {
    return `*${serializeInlineChildren(element)}*`
  }
  if (tag === 'code') {
    return `\`${readNodeText(element)}\``
  }
  if (tag === 'a') {
    const href = element.getAttribute('href')
    return `[${serializeInlineChildren(element)}](${href ?? '#'})`
  }
  if (tag === 'br') {
    return '\n'
  }
  return undefined
}

function serializeInlineNode(child: ChildNode): string {
  if (child.nodeType === 3) {
    return readNodeText(child)
  }
  if (!(child instanceof HTMLElement)) {
    return ''
  }
  const formatted = serializeElementTag(child, child.tagName.toLowerCase())
  return formatted ?? serializeInlineChildren(child)
}

function serializeInlineChildren(element: HTMLElement): string {
  return Array.from(element.childNodes).map(serializeInlineNode).join('')
}
