import { describe, expect, it } from 'vitest'
import { annotateDeliverableHeadingsWithIssueNumbers } from '../index'

describe('annotateDeliverableHeadingsWithIssueNumbers', () => {
  it('writes each deliverable issue number at the end of its heading', () => {
    const annotated = annotateDeliverableHeadingsWithIssueNumbers({
      deliveryMarkdown: [
        '# Epic',
        '',
        '### M1: Foundation',
        '',
        '#### D1.1: Build the store',
        '',
        '- Outcome: the store reads',
        '',
        '#### D1.2: Wire the adapter',
      ].join('\n'),
      issueNumberByDeliverableCode: new Map([
        ['D1.1', 505],
        ['D1.2', 506],
      ]),
    })

    expect(annotated).toContain('#### D1.1: Build the store (#505)')
    expect(annotated).toContain('#### D1.2: Wire the adapter (#506)')
    expect(annotated).toContain('### M1: Foundation')
    expect(annotated).toContain('- Outcome: the store reads')
  })

  it('leaves headings that already carry a number, and headings without one, alone', () => {
    const deliveryMarkdown = [
      '### M1: Foundation',
      '#### D1.1: Build the store (#505)',
      '#### D1.2: Wire the adapter',
      '#### Not a deliverable',
    ].join('\n')

    expect(
      annotateDeliverableHeadingsWithIssueNumbers({
        deliveryMarkdown,
        issueNumberByDeliverableCode: new Map([['D1.1', 507]]),
      }),
    ).toStrictEqual(deliveryMarkdown)
  })

  it('matches a heading through surrounding whitespace', () => {
    const annotated = annotateDeliverableHeadingsWithIssueNumbers({
      deliveryMarkdown: '  #### D1.1: Build the store  ',
      issueNumberByDeliverableCode: new Map([['D1.1', 505]]),
    })

    expect(annotated).toStrictEqual('  #### D1.1: Build the store   (#505)')
  })
})
