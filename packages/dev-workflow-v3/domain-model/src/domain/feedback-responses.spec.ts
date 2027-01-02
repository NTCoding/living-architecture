import { describe, expect, it } from 'vitest'
import { FeedbackResponse, FeedbackResponses } from './feedback-responses'
import { proposedResponse } from './__fixtures__/feedback-test-fixtures'

const responses = FeedbackResponses.parse([
  proposedResponse({ scopeChange: 'Also renames the port.' }),
  proposedResponse({ commentId: 502, action: 'discuss', response: 'Bytes or lines?' }),
  proposedResponse({ commentId: 503, action: 'reject', response: 'The rule needs both.' }),
])

describe('FeedbackResponses', () => {
  it('has one line for every response, and the decisions of the person come first', () => {
    expect(responses.text()).toBe(
      [
        '### Needs your decision',
        '1. **The adapter decides too much.** Bytes or lines?',
        '### I will fix',
        '2. **The adapter decides too much.** The rule moves to the value object. This goes beyond the issue: Also renames the port.',
        "### I won't change",
        '3. **The adapter decides too much.** The rule needs both.',
      ].join('\n\n'),
    )
  })

  it('has only the lines when the agent fixes everything', () => {
    const fixes = [proposedResponse(), proposedResponse({ response: 'I add:\n- a test' })]

    expect(FeedbackResponses.parse(fixes).text()).toBe(
      [
        '1. **The adapter decides too much.** The rule moves to the value object.',
        '2. **The adapter decides too much.** I add:',
        '   - a test',
      ].join('\n'),
    )
  })

  it('tells an agent which comment has which number', () => {
    expect(responses.agreements()).toMatch(
      /^1\. comment 502 src[^]*discuss: Bytes or lines\?\n2\. comment 501 [^]*\n3\. comment 503 /,
    )
  })

  it.each([
    ['fixes', responses.fixes(), [501]],
    ['rejections', responses.rejections(), [503]],
    ['open decisions', responses.undecided(), [502]],
    ['responses', responses.all(), [501, 502, 503]],
  ])('returns its %s', (_label, found, commentIds) => {
    expect(found.map((response) => response.commentId())).toStrictEqual(commentIds)
  })

  it.each([
    ['asks a person before it rejects their direction', true, false, 'discuss'],
    ['rejects the direction of a person after they decided', true, true, 'reject'],
    ['rejects the finding of a reviewer', false, false, 'reject'],
  ])('%s', (_label, fromPerson, personHasSpoken, action) => {
    const proposal = {
      commentId: 501,
      raisedBy: 'octocat',
      place: 'src/order.ts:12',
      summary: 'Please rename this.',
      problem: 'The name is hard to read.',
      response: 'The name is a domain term.',
      scopeChange: null,
      action: 'reject' as const,
      fromPerson,
    }

    expect(
      FeedbackResponses.fromProposals([proposal], personHasSpoken)
        .toJSON()
        .map((response) => response.action),
    ).toStrictEqual([action])
  })

  it('finds the response to a comment', () => {
    expect(responses.responseTo(502)?.action()).toBe('discuss')
  })

  it('finds no response to a comment that it does not contain', () => {
    expect(responses.responseTo(7)).toBeNull()
  })

  it('returns the scope changes that it contains', () => {
    expect(responses.scopeChanges()).toStrictEqual(['Also renames the port.'])
  })
})

describe('FeedbackResponse', () => {
  it('records an approved fix before the code changes', () => {
    expect(FeedbackResponse.parse(proposedResponse()).approvedReply(2)).toBe(
      '[dev-workflow-v3] [cycle 2] Confirmed with user: The rule moves to the value object.',
    )
  })

  it('records an approved rejection with its reason', () => {
    const rejection = FeedbackResponse.parse(
      proposedResponse({ action: 'reject', response: 'The rule needs both.' }),
    )

    expect(rejection.approvedReply(2)).toBe(
      '[dev-workflow-v3] [cycle 2] ❌ **Rejected**: The rule needs both.',
    )
  })

  it('describes the agreement for the agents that work with it', () => {
    expect(FeedbackResponse.parse(proposedResponse()).agreement()).toBe(
      'src/order.ts:12 [code-review] A domain decision sits in the adapter.\n  fix: The rule moves to the value object.',
    )
  })

  it('rejects a response without words', () => {
    expect(() => FeedbackResponse.parse(proposedResponse({ response: ' ' }))).toThrow(
      'String must contain at least 1 character(s)',
    )
  })
})
