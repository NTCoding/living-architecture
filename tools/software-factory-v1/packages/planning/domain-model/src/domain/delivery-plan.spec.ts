import { describe, expect, it } from 'vitest'
import { DeliveryPlan, PlannedDeliverableNotFoundError } from '../index'

const PLAN = [
  '# Delivery Plan: Role Cache',
  '',
  '## Milestones and deliverables',
  '',
  '### M1: Foundation',
  '',
  '#### D1.1: Build the store (#501)',
  '',
  '- Value: the store reads.',
  '- Acceptance criteria:',
  '  - The store opens an empty file.',
  '  - The store refuses a broken file.',
  '- Verification:',
  '  - `pnpm nx test store` passes.',
  '',
  '#### D1.2: Wire the adapter',
  '',
  '- Issue: none',
  '',
  '### M2: Rollout',
  '',
  '#### D2.1: Ship it',
  '',
  '- Issue: #503',
  '',
  '## Dependencies',
  '',
  'M2 needs M1.',
].join('\n')

function titlesAndIssuesOf(markdown: string): readonly (readonly [string, number | undefined])[] {
  return DeliveryPlan.fromMarkdown(markdown)
    .milestones()
    .flatMap((milestone) => milestone.deliverables)
    .map((deliverable) => [deliverable.title, deliverable.issueNumber])
}

describe('DeliveryPlan', () => {
  it('reads its own title', () => {
    expect(DeliveryPlan.fromMarkdown(PLAN).title()).toBe('Delivery Plan: Role Cache')
  })

  it('has no title when the document has no main heading', () => {
    expect(DeliveryPlan.fromMarkdown('### M1: Foundation').title()).toBeUndefined()
  })

  it('reads its milestones in document order', () => {
    expect(
      DeliveryPlan.fromMarkdown(PLAN)
        .milestones()
        .map((milestone) => `${milestone.code} ${milestone.title}`),
    ).toStrictEqual(['M1 Foundation', 'M2 Rollout'])
  })

  it('reads the issue number at the end of a heading or on an issue line', () => {
    expect(titlesAndIssuesOf(PLAN)).toStrictEqual([
      ['Build the store', 501],
      ['Wire the adapter', undefined],
      ['Ship it', 503],
    ])
  })

  it('keeps an issue mentioned inside a title as part of the title', () => {
    expect(titlesAndIssuesOf('### M1: Fixes\n#### D1.1: Fix #12 for good')).toStrictEqual([
      ['Fix #12 for good', undefined],
    ])
  })

  it('reads the acceptance criteria of a deliverable up to its next label', () => {
    const [store] = DeliveryPlan.fromMarkdown(PLAN).milestones()[0]?.deliverables ?? []

    expect(store?.acceptanceCriteria).toStrictEqual([
      'The store opens an empty file.',
      'The store refuses a broken file.',
    ])
  })

  it('reads acceptance criteria that end the document', () => {
    const [deliverable] = DeliveryPlan.fromMarkdown(
      '### M1: One\n#### D1.1: Do it\n- Acceptance criteria:\n  - It is done.',
    ).deliverablesWithoutIssue()

    expect(deliverable?.acceptanceCriteria).toStrictEqual(['It is done.'])
  })

  it('reads an acceptance criterion written over two lines as one', () => {
    const [deliverable] = DeliveryPlan.fromMarkdown(
      [
        '### M1: One',
        '#### D1.1: Do it',
        '- Acceptance criteria:',
        '',
        '  - The store opens',
        '    an empty file.',
        '',
        '  - The store refuses a broken file.',
      ].join('\n'),
    ).deliverablesWithoutIssue()

    expect(deliverable?.acceptanceCriteria).toStrictEqual([
      'The store opens an empty file.',
      'The store refuses a broken file.',
    ])
  })

  it.each([
    { written: 'None.', codes: [] },
    { written: 'None; it may run in parallel with D1.0.', codes: [] },
    { written: 'D1.0.', codes: ['D1.0'] },
    { written: 'D1.0, because the gate must be green.', codes: ['D1.0'] },
    { written: 'D0.2, D1.1, and D1.5.', codes: ['D0.2', 'D1.1', 'D1.5'] },
    { written: 'D1.1 and D3.1. It may run in parallel with D3.2.', codes: ['D1.1', 'D3.1'] },
  ])('waits for $codes when its dependencies are "$written"', ({ written, codes }) => {
    const [deliverable] = DeliveryPlan.fromMarkdown(
      `### M1: One\n#### D4.1: Do it\n- Dependencies:\n  - ${written}\n- Out of scope:\n  - D9.9`,
    ).deliverablesWithoutIssue()

    expect(deliverable?.dependsOn).toStrictEqual(codes)
  })

  it('reads the dependencies on the line of their label', () => {
    const [deliverable] = DeliveryPlan.fromMarkdown(
      '### M1: One\n#### D4.1: Do it\n- Dependencies: D1.1, D1.1',
    ).deliverablesWithoutIssue()

    expect(deliverable?.dependsOn).toStrictEqual(['D1.1'])
  })

  it('carries everything the plan writes about a deliverable', () => {
    const [adapter] = DeliveryPlan.fromMarkdown(PLAN).deliverablesWithoutIssue()

    expect(adapter).toStrictEqual({
      milestoneCode: 'M1',
      code: 'D1.2',
      title: 'Wire the adapter',
      markdown: '#### D1.2: Wire the adapter\n\n- Issue: none',
      acceptanceCriteria: [],
      dependsOn: [],
    })
  })

  it('ends the text of a deliverable at the next section of the document', () => {
    const [, rollout] = DeliveryPlan.fromMarkdown(PLAN).milestones()

    expect(rollout?.deliverables[0]?.markdown).toBe('#### D2.1: Ship it\n\n- Issue: #503')
  })

  it('reads headings inside a code block as code', () => {
    const plan = [
      '### M1: One',
      '#### D1.1: Do it',
      '```markdown',
      '#### D9.9: An example',
      '```',
      'After the example.',
      '#### Notes',
    ].join('\n')

    const [deliverable, ...others] = DeliveryPlan.fromMarkdown(plan).deliverablesWithoutIssue()

    expect(others).toStrictEqual([])
    expect(deliverable?.markdown).toContain('After the example.')
    expect(deliverable?.markdown).not.toContain('Notes')
  })

  it('leaves out a deliverable written before the first milestone', () => {
    expect(DeliveryPlan.fromMarkdown('#### D1.1: Homeless').milestones()).toStrictEqual([])
  })

  it('writes the issue number at the end of the deliverable heading', () => {
    const written = DeliveryPlan.fromMarkdown(PLAN).withIssue({
      deliverableCode: 'D1.2',
      issueNumber: 502,
    })

    expect(written.toString()).toBe(
      PLAN.replace('#### D1.2: Wire the adapter', '#### D1.2: Wire the adapter (#502)'),
    )
    expect(written.deliverablesWithoutIssue()).toStrictEqual([])
  })

  it.each([
    { why: 'the plan has no such deliverable', deliverableCode: 'D9.9' },
    { why: 'the deliverable already has an issue', deliverableCode: 'D1.1' },
  ])('refuses an issue number when $why', ({ deliverableCode }) => {
    expect(() =>
      DeliveryPlan.fromMarkdown(PLAN).withIssue({ deliverableCode, issueNumber: 900 }),
    ).toThrow(PlannedDeliverableNotFoundError)
  })
})
