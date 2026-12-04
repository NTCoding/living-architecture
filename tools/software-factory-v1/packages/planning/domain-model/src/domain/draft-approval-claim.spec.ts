import { describe, expect, it } from 'vitest'
import { DraftClaimsApprovalError, refuseDraftApprovalClaim } from '../index'

const DOCUMENT_TYPE = 'problem-definition'

describe('refuseDraftApprovalClaim', () => {
  it('refuses the draft and quotes the line with which it opens a claim of approval', () => {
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
      refuseDraftApprovalClaim({ docType: DOCUMENT_TYPE, markdown })
    }).toThrow(new DraftClaimsApprovalError(DOCUMENT_TYPE, '**Status:** Approved'))
  })

  it('reads a claim that is indented and written in lower case', () => {
    const markdown = ['# Problem Definition', '   **status:**   approved   ', '', '## Who'].join(
      '\n',
    )

    expect(() => {
      refuseDraftApprovalClaim({ docType: DOCUMENT_TYPE, markdown })
    }).toThrow(DraftClaimsApprovalError)
  })

  it('reads the whole draft for the claim when it holds no section at all', () => {
    expect(() => {
      refuseDraftApprovalClaim({
        docType: DOCUMENT_TYPE,
        markdown: '# Problem Definition\n\n**Status:** Approved\n',
      })
    }).toThrow(DraftClaimsApprovalError)
  })

  it('reads the claim across the windows line endings a writer may send', () => {
    expect(() => {
      refuseDraftApprovalClaim({
        docType: DOCUMENT_TYPE,
        markdown: '# Problem Definition\r\n\r\n**Status:** Approved\r\n\r\n## Who\r\n',
      })
    }).toThrow(DraftClaimsApprovalError)
  })

  it('leaves a claim a document writes below its first section to the section', () => {
    expect(() => {
      refuseDraftApprovalClaim({
        docType: DOCUMENT_TYPE,
        markdown: ['# Problem Definition', '', '## Decision', '', '**Status:** Approved'].join(
          '\n',
        ),
      })
    }).not.toThrow()
  })

  it('accepts a draft whose opening block only says what the document is', () => {
    expect(() => {
      refuseDraftApprovalClaim({
        docType: DOCUMENT_TYPE,
        markdown: ['# Problem Definition', '', '**Status:** draft', '', '## Who'].join('\n'),
      })
    }).not.toThrow()
  })
})
