import { describe, expect, it } from 'vitest'
import { PersonReply } from './person-reply'
import { InvalidPersonRequest, PersonRequest, ReplyDoesNotFit } from './person-request'
import { proposedResponse } from './__fixtures__/feedback-test-fixtures'

const approve = PersonReply.parse({ kind: 'approve' })
const change = PersonReply.parse({ kind: 'change', changes: 'Split the second item.' })
const answer = PersonReply.parse({ kind: 'answer', answer: 'Bytes.' })
const carryOn = PersonReply.parse({ kind: 'continue' })

const question = PersonRequest.parse({ kind: 'question', question: 'Which port?' })
const stopped = PersonRequest.parse({ kind: 'stopped', reason: 'The time ran out.' })
const writtenPlan = {
  kind: 'plan',
  plan: '### 1. Do it',
  question: null,
  scopeChanges: [],
  earlierWords: [],
}
const plan = PersonRequest.parse(writtenPlan)
const openPlan = PersonRequest.parse({ ...writtenPlan, question: 'Bytes or lines?' })
const responses = PersonRequest.parse({
  kind: 'responses',
  responses: [proposedResponse({ scopeChange: 'Also renames the port.' })],
  earlierWords: ['Rename it too.'],
})
const openResponses = PersonRequest.parse({
  kind: 'responses',
  responses: [proposedResponse({ action: 'discuss' }), proposedResponse({ action: 'discuss' })],
  earlierWords: [],
})

describe('PersonRequest', () => {
  it.each([
    ['a question', question, ['answer']],
    ['a stopped agent', stopped, ['continue', 'answer']],
    ['a plan', plan, ['approve', 'change']],
    ['a plan with an open question', openPlan, ['answer', 'change']],
    ['responses', responses, ['approve', 'change']],
    ['responses that need a decision', openResponses, ['change']],
  ])('lists the replies that fit %s', (_label, request, replies) => {
    expect(request.replies()).toStrictEqual(replies)
  })

  it.each([
    ['an answer to a question', question, answer],
    ['a continuation of a stopped agent', stopped, carryOn],
    ['the approval of a plan', plan, approve],
    ['a change to a plan', plan, change],
    ['an answer to the question in a plan', openPlan, answer],
    ['the approval of the responses', responses, approve],
    ['a change to the responses', openResponses, change],
  ])('accepts %s', (_label, request, reply) => {
    expect(request.refusalOf(reply)).toBeNull()
  })

  it.each([
    ['the approval of a question', question, approve, 'The run waits for an answer to a question.'],
    [
      'the approval of a stopped agent',
      stopped,
      approve,
      'The run waits for a decision about an agent that stopped before it finished.',
    ],
    [
      'an answer to a plan without a question',
      plan,
      answer,
      'The run waits for a decision on the plan.',
    ],
    [
      'the approval of a plan with an open question',
      openPlan,
      approve,
      "The plan can't be approved before its open question has an answer.",
    ],
    [
      'an answer to the responses',
      responses,
      answer,
      'The run waits for a decision on the responses.',
    ],
    [
      'the approval of responses that need a decision',
      openResponses,
      approve,
      "The responses can't be approved before you decide about response 1 and response 2.",
    ],
  ])('refuses %s', (_label, request, reply, refusal) => {
    expect(request.refusalOf(reply)).toBe(refusal)
  })

  it('stops a reply that does not fit', () => {
    expect(() => plan.requireFit(answer)).toThrow(ReplyDoesNotFit)
  })

  it('lets a reply through that fits', () => {
    expect(() => plan.requireFit(approve)).not.toThrow()
  })

  it.each([
    ['a question', question],
    ['a stopped agent', stopped],
    ['a plan', plan],
    ['responses', responses],
  ])('is written down with the text and the replies of %s', (_label, request) => {
    expect(request.toJSON()).toMatchObject({
      kind: request.kind(),
      text: request.text(),
      replies: request.replies(),
    })
  })

  it('reads a request that it wrote down before', () => {
    expect(PersonRequest.parse(plan.toJSON()).toJSON()).toStrictEqual(plan.toJSON())
  })

  it.each([
    ['a question', question, 'Which port?'],
    ['a stopped agent', stopped, 'The time ran out.'],
    ['a plan', plan, '### 1. Do it'],
    ['a plan with an open question', openPlan, '### 1. Do it\n\nQuestion: Bytes or lines?'],
    [
      'a plan that changes the scope',
      PersonRequest.parse({ ...writtenPlan, scopeChanges: ['Also renames the port.'] }),
      '### 1. Do it\n\nScope change: Also renames the port.',
    ],
    ['responses', responses, responses.responses().text()],
  ])('shows the text of %s', (_label, request, text) => {
    expect(request.text()).toBe(text)
  })

  it('reads nothing from what an older version of the factory waited for', () => {
    expect(PersonRequest.parseIfKnown({ question: 'Which port?' })).toBeNull()
  })

  it('returns the open question of a plan', () => {
    expect(openPlan.question()).toBe('Bytes or lines?')
  })

  it('returns the question of an agent', () => {
    expect(question.question()).toBe('Which port?')
  })

  it.each([
    ['a stopped agent', stopped],
    ['responses', responses],
    ['a plan without a question', plan],
  ])('has no question for %s', (_label, request) => {
    expect(request.question()).toBeNull()
  })

  it.each([
    ['responses', responses, ['Rename it too.']],
    ['a plan', PersonRequest.parse({ ...writtenPlan, earlierWords: ['Split it.'] }), ['Split it.']],
    ['a question', question, []],
  ])('keeps what the person said before about %s', (_label, request, words) => {
    expect(request.earlierWords()).toStrictEqual(words)
  })

  it.each([
    [
      'a plan',
      PersonRequest.parse({ ...writtenPlan, scopeChanges: ['Also renames the port.'] }),
      ['Also renames the port.'],
    ],
    ['responses', responses, ['Also renames the port.']],
    ['a question', question, []],
  ])('returns the scope changes in %s', (_label, request, changes) => {
    expect(request.scopeChanges()).toStrictEqual(changes)
  })

  it('returns the plan on its own', () => {
    expect(openPlan.plan()).toBe('### 1. Do it')
  })

  it('settles what the person said before the plan they approve', () => {
    const revised = PersonRequest.parse({ ...writtenPlan, earlierWords: ['Leave the adapter.'] })

    expect(revised.settledByApproval()).toStrictEqual([
      'A person said about the plan: Leave the adapter.',
      'A person approved this plan:\n### 1. Do it',
    ])
  })

  it('settles nothing about a plan when the run waits for an answer', () => {
    expect(question.settledByApproval()).toStrictEqual([])
  })

  it('has no plan when the run waits for an answer', () => {
    expect(question.plan()).toBeNull()
  })

  it('tells what the run waits for', () => {
    expect(responses.kind()).toBe('responses')
  })

  it('rejects a request it does not know', () => {
    expect(() => PersonRequest.parse({ kind: 'coffee' })).toThrow(InvalidPersonRequest)
  })
})
