import { describe, expect, it } from 'vitest'
import { AgentConversation } from './agent-conversation'
import { PersonReply } from './person-reply'
import { InvalidPersonRequest, PersonRequest, ReplyDoesNotFit } from './person-request'
import { proposedResponse } from './__fixtures__/feedback-test-fixtures'

const saidAt = '2026-11-28T11:20:00.000Z'
const answeredAt = '2026-11-28T11:21:00.000Z'
const times = { saidAt, answeredAt }

const approve = PersonReply.parse({ kind: 'approve' })
const answer = PersonReply.parse({ kind: 'answer', answer: 'Bytes.' })
const carryOn = PersonReply.parse({ kind: 'continue' })
const skip = PersonReply.parse({ kind: 'skip' })

function raised(title: string): AgentConversation {
  return AgentConversation.parse({
    kind: 'problem',
    title,
    context: 'Both would work.',
    request: 'Which one?',
    needs: 'I need one of them.',
    raisedBy: 'implementer',
  })
}

const stop = {
  raisedBy: 'implementer',
  title: 'I ran out of time',
  context: 'The work is kept.',
  request: 'Can I carry on?',
  needs: 'Continue.',
}

const question = PersonRequest.fromQuestions([raised('The unit'), raised('The port')])
const stopped = PersonRequest.fromStop(stop)
const stoppedForChecks = PersonRequest.fromStop({ ...stop, raisedBy: 'factory', canSkip: true })
const drafted = {
  plan: '### 1. Do it',
  summary: 'The list gets a unit.',
  url: 'https://github.test/issues/600#issuecomment-1',
  scopeChanges: [],
  isChanged: false,
}
const plan = PersonRequest.fromPlan(drafted)
const pullRequestUrl = 'https://github.test/pull/600'
const responses = PersonRequest.fromResponses({
  responses: [proposedResponse({ scopeChange: 'Also renames the port.' })],
  pullRequestUrl,
  areAboutChecks: false,
})
const openResponses = PersonRequest.fromResponses({
  responses: [
    proposedResponse(),
    proposedResponse({ action: 'discuss' }),
    proposedResponse({ action: 'discuss' }),
  ],
  pullRequestUrl,
  areAboutChecks: false,
})

describe('PersonRequest', () => {
  it.each([
    ['a question', question, ['answer']],
    ['a stopped agent', stopped, ['continue', 'answer']],
    ['a stop that the run can skip', stoppedForChecks, ['continue', 'skip', 'answer']],
    ['a plan', plan, ['approve', 'answer']],
    ['responses', responses, ['approve', 'answer']],
    ['responses that need a decision', openResponses, ['answer']],
  ])('lists the replies that fit %s', (_label, request, replies) => {
    expect(request.replies()).toStrictEqual(replies)
  })

  it.each([
    ['an answer to a question', question, answer],
    ['a continuation of a stopped agent', stopped, carryOn],
    ['a skip of something that can be skipped', stoppedForChecks, skip],
    ['the approval of a plan', plan, approve],
    ['the approval of the responses', responses, approve],
  ])('accepts %s', (_label, request, reply) => {
    expect(request.refusalOf(reply)).toBeNull()
    expect(() => {
      request.requireFit(reply)
    }).not.toThrow()
  })

  it.each([
    ['the approval of a question', question, approve, 'The run waits for an answer to a question.'],
    [
      'a skip of something that the run needs',
      stopped,
      skip,
      "The run stopped for something that it can't go on without.",
    ],
    ['a continuation of a plan', plan, carryOn, 'The run waits for a decision on the plan.'],
    [
      'a continuation of the responses',
      responses,
      carryOn,
      'The run waits for a decision on the responses.',
    ],
    [
      'the approval of undecided responses',
      openResponses,
      approve,
      "The responses can't be approved before you decide about 1 and 2.",
    ],
    [
      'an answer to a conversation that does not exist',
      question,
      PersonReply.parse({ kind: 'answer', answer: 'Bytes.', conversation: 3 }),
      'There is no open conversation 3.',
    ],
  ])('refuses %s', (_label, request, reply, refusal) => {
    expect(request.refusalOf(reply)).toBe(refusal)
    expect(() => {
      request.requireFit(reply)
    }).toThrow(new ReplyDoesNotFit(refusal))
  })

  it('stays open while the person only asks something', () => {
    const talked = question.answeredWith(answer, { text: 'Both.', isDecided: false }, times)

    expect(talked.isSettled()).toBe(false)
    expect(talked.conversations()[0]?.toJSON().messages).toStrictEqual([
      { from: 'person', text: 'Bytes.', at: saidAt },
      { from: 'agent', text: 'Both.', at: answeredAt },
    ])
    expect(talked.version()).not.toBe(question.version())
  })

  it('is settled when every conversation is decided', () => {
    const first = question.answeredWith(answer, { text: 'I will.', isDecided: true }, times)
    const second = first.answeredWith(answer, { text: 'I will.', isDecided: true }, times)

    expect(first.isSettled()).toBe(false)
    expect(first.text()).toBe(raised('The port').text(null))
    expect(second.isSettled()).toBe(true)
    expect(second.words()).toStrictEqual([
      'The unit: Which one?\nPerson: Bytes.\nAgent: I will.',
      'The port: Which one?\nPerson: Bytes.\nAgent: I will.',
    ])
  })

  it('refuses words for a conversation that is already resolved', () => {
    const toTheFirst = PersonReply.parse({ kind: 'answer', answer: 'Lines.', conversation: 1 })
    const settled = question.answeredWith(answer, { text: 'I will.', isDecided: true }, times)

    expect(settled.refusalOf(toTheFirst)).toBe('There is no open conversation 1.')
  })

  it('takes a decision without words for everything that is open', () => {
    const decided = plan.decidedBy(approve, saidAt)

    expect(decided.isSettled()).toBe(true)
    expect(decided.decidedBy(approve, answeredAt).version()).toBe(decided.version())
    expect(decided.words()).toStrictEqual([])
  })

  it('lets only a button decide about something that the run can skip', () => {
    expect(stoppedForChecks.isDecidedByWords()).toBe(false)
    expect(stopped.isDecidedByWords()).toBe(true)
    expect(question.isDecidedByWords()).toBe(true)
  })

  it('keeps what was settled before it and the work that the agent needs again', () => {
    const settled = plan.answeredWith(answer, { text: 'I will.', isDecided: true }, times)
    const next = stopped.after(settled, { plan: '### 1. Do it', responses: [] })

    expect(next.plan()).toBe('### 1. Do it')
    expect(next.conversations()).toHaveLength(2)
    expect(next.words()).toStrictEqual(settled.words())
  })

  it('has nothing to keep when nothing was settled before it', () => {
    const next = plan.after(null, { plan: 'An older plan' })

    expect(next.version()).toBe(plan.version())
  })

  it('shows the summary of the plan with a link to the whole plan', () => {
    expect(plan.conversations()[0]?.toJSON().context).toBe(
      'The list gets a unit.\n\n[Read the whole plan](https://github.test/issues/600#issuecomment-1)',
    )
  })

  it('shows what the plan does beyond the issue', () => {
    const changed = PersonRequest.fromPlan({
      ...drafted,
      scopeChanges: ['Renames the port.'],
      isChanged: true,
    })

    expect(changed.text()).toContain('## The changed plan is ready')
    expect(changed.text()).toContain('### Differs from the issue\n\n- Renames the port.')
    expect(changed.scopeChanges()).toStrictEqual(['Renames the port.'])
  })

  it('has the responses, their number and their scope changes', () => {
    expect(responses.text()).toContain('## The review has 1 finding\n')
    expect(openResponses.text()).toContain('## The review has 3 findings\n')
    expect(openResponses.text()).toContain('**What should I do about 1 and 2?**')
    expect(responses.text()).toContain('(https://github.test/pull/600)\n\n**Can I do this?**')
  })

  it('says that checks failed when nobody else found something', () => {
    const aboutChecks = PersonRequest.fromResponses({
      responses: [proposedResponse()],
      pullRequestUrl,
      areAboutChecks: true,
    })

    expect(aboutChecks.text()).toContain('## Checks on GitHub failed\n')
  })

  it('asks to leave the code alone when no finding needs a fix', () => {
    const rejected = PersonRequest.fromResponses({
      responses: [proposedResponse({ action: 'reject' })],
      pullRequestUrl,
      areAboutChecks: false,
    })

    expect(rejected.text()).toContain('**Can I leave the code as it is?**')
  })

  it('knows which checks failed when the run stopped', () => {
    const failedChecks = [{ name: 'main', url: 'https://github.test/checks/main' }]

    expect(PersonRequest.fromStop({ ...stop, failedChecks }).failedChecks()).toStrictEqual(
      failedChecks,
    )
    expect(stopped.failedChecks()).toStrictEqual([])
    expect(plan.failedChecks()).toStrictEqual([])
  })

  it('hands on the responses with their scope changes', () => {
    expect(responses.scopeChanges()).toStrictEqual(['Also renames the port.'])
    expect(responses.responses().all()).toHaveLength(1)
  })

  it.each([
    ['a question', question, 'question', null],
    ['a stopped agent', stopped, 'stopped', null],
    ['a plan', plan, 'plan', '### 1. Do it'],
    ['responses', responses, 'responses', null],
  ])('knows the kind and the plan of %s', (_label, request, kind, writtenPlan) => {
    expect(request.kind()).toBe(kind)
    expect(request.plan()).toBe(writtenPlan)
  })

  it('has no responses and no scope changes before anybody planned them', () => {
    expect(plan.responses().all()).toStrictEqual([])
    expect(question.scopeChanges()).toStrictEqual([])
    expect(stopped.scopeChanges()).toStrictEqual([])
  })

  it('settles the plan and what was said about it', () => {
    const talked = plan.answeredWith(answer, { text: 'Both.', isDecided: false }, times)

    expect(talked.decidedBy(approve, answeredAt).settledByApproval()).toStrictEqual([
      'This was said about the plan:\nThe plan is ready: Can I implement this plan?\nPerson: Bytes.\nAgent: Both.\nPerson: Approved.',
      'A person approved this plan:\n### 1. Do it',
    ])
    expect(question.settledByApproval()).toStrictEqual([])
  })

  it('numbers the conversations when several are open', () => {
    expect(question.text()).toBe(`${raised('The unit').text(1)}\n\n${raised('The port').text(2)}`)
  })

  it('survives being written down', () => {
    const written: unknown = JSON.parse(JSON.stringify(question))

    expect(PersonRequest.parse(written).version()).toBe(question.version())
    expect(written).toMatchObject({
      text: question.text(),
      replies: ['answer'],
      version: question.version(),
    })
  })

  it.each([
    null,
    { kind: 'question', question: 'Which port?' },
    { kind: 'question', conversations: [{ title: 'Which port?' }] },
    { kind: 'shout' },
  ])("refuses %j, because the factory doesn't know it", (value) => {
    expect(PersonRequest.parseIfKnown(value)).toBeNull()
    expect(() => PersonRequest.parse(value)).toThrow(new InvalidPersonRequest(value))
  })
})
