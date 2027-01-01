/**
 * An agent gives its last answer as data, for the next step of the work. These are the kinds of
 * values in it.
 * @riviere-role ui-state-hook
 */
export type AnswerValue =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'nothing' }
  | { readonly kind: 'list'; readonly items: readonly AnswerValue[] }
  | { readonly kind: 'fields'; readonly fields: readonly AnswerField[] }

/** @riviere-role ui-state-hook */
export interface AnswerField {
  readonly key: string
  readonly label: string
  readonly value: AnswerValue
}

const DATA_ANSWER = /^(?:```json\s*)?(?<json>\{[\s\S]*\})(?:\s*```)?$/
const TAG = /<\/?[a-z][^<>]*>/gi
const MARKDOWN_SIGNS = /[`*#]+/g
const PREVIEW_LENGTH = 220
const WORDS_IN_A_SENTENCE = 4

function inWords(key: string): string {
  const words = key
    .replaceAll(/(?<before>[a-z0-9])(?<after>[A-Z])/g, '$<before> $<after>')
    .replaceAll(/[-_]+/g, ' ')
    .toLowerCase()
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`
}

/** The list of reviews has the same words for the result of a reviewer. */
const RESULTS: Readonly<Record<string, string>> = {
  APPROVED: 'Approved',
  OPEN_FEEDBACK: 'Has comments',
}

/** A word such as OPEN_FEEDBACK is written for a program. */
function asReadableText(text: string): string {
  return RESULTS[text] ?? (/^[A-Z]+(?:_[A-Z]+)*$/.test(text) ? inWords(text) : text)
}

function readValue(value: unknown): AnswerValue {
  if (Array.isArray(value)) {
    return value.length === 0 ? { kind: 'nothing' } : { kind: 'list', items: value.map(readValue) }
  }
  if (typeof value === 'object' && value !== null) {
    return {
      kind: 'fields',
      fields: Object.entries(value).map(([key, field]) => ({
        key,
        label: inWords(key),
        value: readValue(field),
      })),
    }
  }
  if (typeof value === 'boolean') {
    return { kind: 'text', text: value ? 'Yes' : 'No' }
  }
  if (value === null) {
    return { kind: 'nothing' }
  }
  const text = typeof value === 'string' ? value.trim() : JSON.stringify(value)
  return text.length === 0 ? { kind: 'nothing' } : { kind: 'text', text: asReadableText(text) }
}

/** A model sometimes puts a backslash before a sign that needs none, which is not valid JSON. */
function withoutNeedlessBackslashes(json: string): string {
  return json.replaceAll(/\\(?<sign>[\s\S])/g, (pair, sign: string) =>
    String.raw`"\/bfnrtu`.includes(sign) ? pair : sign,
  )
}

/**
 * The fields of an answer that is data, or nothing when the agent wrote normal text.
 * @riviere-role ui-state-hook
 */
export function answerFieldsIn(content: string): readonly AnswerField[] | undefined {
  const json = DATA_ANSWER.exec(content.trim())?.groups?.['json']
  if (json === undefined) {
    return undefined
  }
  try {
    const answer = readValue(JSON.parse(withoutNeedlessBackslashes(json)))
    return answer.kind === 'fields' ? answer.fields : undefined
  } catch {
    return undefined
  }
}

function textsIn(value: AnswerValue): readonly string[] {
  switch (value.kind) {
    case 'text':
      return [value.text]
    case 'nothing':
      return []
    case 'list':
      return value.items.flatMap(textsIn)
    case 'fields':
      return value.fields.flatMap((field) => textsIn(field.value))
  }
}

/** The first text that reads like a sentence says more than the number of a comment or a path. */
function previewOfFields(fields: readonly AnswerField[]): string {
  const texts = textsIn({ kind: 'fields', fields })
  const sentence = texts.find((text) => text.split(/\s+/).length >= WORDS_IN_A_SENTENCE)
  return sentence ?? texts[0] ?? 'An answer without text'
}

function shortened(text: string): string {
  if (text.length <= PREVIEW_LENGTH) {
    return text
  }
  const start = text.slice(0, PREVIEW_LENGTH)
  return `${start.slice(0, Math.max(start.lastIndexOf(' '), 1))}…`
}

/**
 * The first words of a message in one line, without the signs that are only for the agents.
 * @riviere-role ui-state-hook
 */
export function previewOf(content: string): string {
  const fields = answerFieldsIn(content)
  const firstParagraph = content
    .replaceAll(TAG, ' ')
    .trim()
    .split(/\n\s*\n/, 1)
    .join('')
  const preview = fields === undefined ? firstParagraph : previewOfFields(fields)
  return shortened(preview.replaceAll(MARKDOWN_SIGNS, '').replaceAll(/\s+/g, ' ').trim())
}
