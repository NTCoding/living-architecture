import { describe, expect, it } from 'vitest'
import { PlanningDocumentMarkdown } from '../index'

const DOCUMENT_LINES = [
  '# Problem Definition: Waiting On Me',
  '',
  '## Who has the problem',
  '',
  'Maintainers who wait on every stage.',
]
const DOCUMENT = DOCUMENT_LINES.join('\n')
const TERMINATED_DOCUMENT = `${DOCUMENT}\n`

describe('PlanningDocumentMarkdown', () => {
  it('ends the text with one newline when its writer left none', () => {
    expect(PlanningDocumentMarkdown.fromText(DOCUMENT).toString()).toBe(TERMINATED_DOCUMENT)
  })

  it('leaves the text ending with one newline as its writer wrote it', () => {
    expect(PlanningDocumentMarkdown.fromText(TERMINATED_DOCUMENT).toString()).toBe(
      TERMINATED_DOCUMENT,
    )
  })

  it('ends the text with one newline when its writer left several', () => {
    expect(PlanningDocumentMarkdown.fromText(`${TERMINATED_DOCUMENT}\n\n\n`).toString()).toBe(
      TERMINATED_DOCUMENT,
    )
  })

  it('ends the text with one LF newline when its writer wrote CRLF throughout', () => {
    const crlfDocument = `${DOCUMENT_LINES.join('\r\n')}\r\n`

    expect(PlanningDocumentMarkdown.fromText(crlfDocument).toString()).toBe(TERMINATED_DOCUMENT)
  })

  it('ends the text with one LF newline when its writer wrote CRLF without one', () => {
    const unterminatedCrlfDocument = DOCUMENT_LINES.join('\r\n')

    expect(PlanningDocumentMarkdown.fromText(unterminatedCrlfDocument).toString()).toBe(
      TERMINATED_DOCUMENT,
    )
  })

  it('holds no text when its writer wrote nothing', () => {
    expect(PlanningDocumentMarkdown.fromText('').toString()).toBe('')
  })
})
