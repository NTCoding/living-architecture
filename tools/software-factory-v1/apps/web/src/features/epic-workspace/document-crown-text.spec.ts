import { describe, expect, it } from 'vitest'
import { extractCrownDocumentText, serializeCrownDocumentText } from './document-crown-text'

describe('extractCrownDocumentText', () => {
  it('extracts leading h1 title stripping legacy answer-count notice from markdown body', () => {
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

  it('re-prepends the extracted heading title when saving body edits', () => {
    const saved = serializeCrownDocumentText('## 1. Overview\n\nUpdated.', 'Software Factory UX')

    expect(saved).toBe('# Software Factory UX\n\n## 1. Overview\n\nUpdated.')
  })

  it('falls back to document title when markdown has no leading h1', () => {
    const extracted = extractCrownDocumentText('## Scope\n\nOnly sections.', 'Architecture')

    expect(extracted).toStrictEqual({
      crownTitle: 'Architecture',
      bodyMarkdown: '## Scope\n\nOnly sections.',
      extractedHeadingTitle: undefined,
      hadGeneratedNotice: false,
    })
    expect(serializeCrownDocumentText('## Scope', undefined)).toBe('## Scope')
  })
})
