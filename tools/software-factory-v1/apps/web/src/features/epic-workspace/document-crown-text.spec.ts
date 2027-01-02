import { describe, expect, it } from 'vitest'
import { extractCrownDocumentText, serializeCrownDocumentText } from './document-crown-text'

describe('extractCrownDocumentText', () => {
  it('takes the crown title from the first level 1 heading', () => {
    const extracted = extractCrownDocumentText(
      '# Software Factory UX\n\n## 1. Overview\n\nBody text.',
      'Fallback',
    )

    expect(extracted).toStrictEqual({
      crownTitle: 'Software Factory UX',
      bodyMarkdown: '## 1. Overview\n\nBody text.',
      extractedHeadingTitle: 'Software Factory UX',
      hadGeneratedNotice: false,
    })
  })

  it('leaves the “Written from your 6 answers.” notice out of the body', () => {
    const extracted = extractCrownDocumentText(
      '# Software Factory UX\n\nWritten from your 6 answers.\n\n## 1. Overview\n\nBody text.',
      'Fallback',
    )

    expect(extracted).toStrictEqual({
      crownTitle: 'Software Factory UX',
      bodyMarkdown: '## 1. Overview\n\nBody text.',
      extractedHeadingTitle: 'Software Factory UX',
      hadGeneratedNotice: true,
    })
  })

  it('uses the document title when the draft has no level 1 heading', () => {
    const extracted = extractCrownDocumentText('## Scope\n\nOnly sections.', 'Architecture')

    expect(extracted).toStrictEqual({
      crownTitle: 'Architecture',
      bodyMarkdown: '## Scope\n\nOnly sections.',
      extractedHeadingTitle: undefined,
      hadGeneratedNotice: false,
    })
  })
})

describe('serializeCrownDocumentText', () => {
  it('writes the extracted heading back above the body', () => {
    const saved = serializeCrownDocumentText('## 1. Overview\n\nUpdated.', 'Software Factory UX')

    expect(saved).toBe('# Software Factory UX\n\n## 1. Overview\n\nUpdated.')
  })

  it('writes the body alone when no heading was extracted', () => {
    expect(serializeCrownDocumentText('## Scope', undefined)).toBe('## Scope')
  })
})
