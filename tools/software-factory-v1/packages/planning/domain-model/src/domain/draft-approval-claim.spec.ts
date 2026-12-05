import { describe, expect, it } from 'vitest'
import { DraftClaimsApprovalError, DraftMarkdown } from '../index'

const DOCUMENT_TYPE = 'problem-definition'

describe('DraftMarkdown', () => {
  it('throws DraftClaimsApprovalError quoting the opening line that claims approval', () => {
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

  it('reads the whole draft for the claim when it holds no section at all', () => {
    expect(() => {
      DraftMarkdown.fromText(DOCUMENT_TYPE, '# Problem Definition\n\n**Status:** Approved\n')
    }).toThrow(DraftClaimsApprovalError)
  })

  it('reads the claim across the windows line endings a writer may send', () => {
    expect(() => {
      DraftMarkdown.fromText(
        DOCUMENT_TYPE,
        '# Problem Definition\r\n\r\n**Status:** Approved\r\n\r\n## Who\r\n',
      )
    }).toThrow(DraftClaimsApprovalError)
  })

  it('leaves a claim a document writes below its first section to the section', () => {
    const text = ['# Problem Definition', '', '## Decision', '', '**Status:** Approved'].join('\n')

    expect(DraftMarkdown.fromText(DOCUMENT_TYPE, text).toString()).toBe(text)
  })

  it('accepts a draft whose opening block only says what the document is', () => {
    const text = ['# Problem Definition', '', '**Status:** draft', '', '## Who'].join('\n')

    expect(DraftMarkdown.fromText(DOCUMENT_TYPE, text).toString()).toBe(text)
  })
})
