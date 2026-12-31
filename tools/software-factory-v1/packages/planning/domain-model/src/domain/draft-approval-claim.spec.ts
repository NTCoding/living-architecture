import { describe, expect, it } from 'vitest'
import { DraftClaimsApprovalError, DraftMarkdown } from '../index'

const DOCUMENT_TYPE = 'problem-definition'

describe('DraftMarkdown', () => {
  it('throws DraftClaimsApprovalError with the opening line that claims approval', () => {
    const markdown = [
      '# Problem Definition: Waiting on me',
      '',
      '**Status:** Approved',
      '',
      '## Who',
      '',
      'Maintainers.',
    ].join('\n')

    expect(() => {
      DraftMarkdown.fromText(DOCUMENT_TYPE, markdown)
    }).toThrow(new DraftClaimsApprovalError(DOCUMENT_TYPE, '**Status:** Approved'))
  })

  it('throws DraftClaimsApprovalError for an indented lowercase approval claim', () => {
    const markdown = ['# Problem Definition', '   **status:**   approved   ', '', '## Who'].join(
      '\n',
    )

    expect(() => {
      DraftMarkdown.fromText(DOCUMENT_TYPE, markdown)
    }).toThrow(DraftClaimsApprovalError)
  })

  it('throws DraftClaimsApprovalError for a claim in a draft that has no section', () => {
    expect(() => {
      DraftMarkdown.fromText(DOCUMENT_TYPE, '# Problem Definition\n\n**Status:** Approved\n')
    }).toThrow(DraftClaimsApprovalError)
  })

  it('throws DraftClaimsApprovalError for a claim in a draft with Windows line endings', () => {
    expect(() => {
      DraftMarkdown.fromText(
        DOCUMENT_TYPE,
        '# Problem Definition\r\n\r\n**Status:** Approved\r\n\r\n## Who\r\n',
      )
    }).toThrow(DraftClaimsApprovalError)
  })

  it('accepts a draft that claims approval below its first section heading', () => {
    const text = ['# Problem Definition', '', '## Decision', '', '**Status:** Approved'].join('\n')

    expect(DraftMarkdown.fromText(DOCUMENT_TYPE, text).toString()).toBe(text)
  })

  it('accepts a draft whose opening lines say it is a draft', () => {
    const text = ['# Problem Definition', '', '**Status:** draft', '', '## Who'].join('\n')

    expect(DraftMarkdown.fromText(DOCUMENT_TYPE, text).toString()).toBe(text)
  })
})
