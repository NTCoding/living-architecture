import { describe, expect, it } from 'vitest'
import { AgentConversation } from './agent-conversation'

const raised = {
  kind: 'problem',
  title: '3 old files have no stage',
  context: 'They were written before stages existed.',
  request: 'Can I delete these 3 files?',
  needs: 'I need a yes, or the files that I have to keep.',
}
const conversation = AgentConversation.parse({ ...raised, raisedBy: 'implementer' })
const saidAt = '2026-11-28T11:20:00.000Z'

describe('AgentConversation', () => {
  it('takes everything that an agent raised at once', () => {
    const conversations = AgentConversation.parseRaised(
      { conversations: [raised, { ...raised, kind: 'idea', title: 'Show the stages' }] },
      'implementer',
    )

    expect(conversations?.map((each) => each.toJSON())).toStrictEqual([
      { ...raised, raisedBy: 'implementer', messages: [], resolved: false },
      {
        ...raised,
        kind: 'idea',
        title: 'Show the stages',
        raisedBy: 'implementer',
        messages: [],
        resolved: false,
      },
    ])
  })

  it.each(['title', 'context', 'request', 'needs'])('refuses a question without its %s', (part) => {
    const incomplete = { conversations: [{ ...raised, [part]: ' ' }] }

    expect(AgentConversation.parseRaised(incomplete, 'implementer')).toBeNull()
  })

  it.each([
    ['planner', 'planner'],
    ['factory', 'implementer'],
  ])('lets the person talk about what the %s raised with the %s', (raisedBy, agent) => {
    expect(AgentConversation.parse({ ...raised, raisedBy }).answeredBy()).toBe(agent)
  })

  it('counts as discussed once an agent answered the person', () => {
    const decided = conversation.with({ from: 'person', text: 'Approved.', at: saidAt })

    expect(decided.wasDiscussed()).toBe(false)
    expect(decided.with({ from: 'agent', text: 'Done.', at: saidAt }).wasDiscussed()).toBe(true)
  })

  it('stays open until somebody resolves it', () => {
    const answered = conversation.with({ from: 'agent', text: 'In March.', at: saidAt })

    expect(answered.isResolved()).toBe(false)
    expect(answered.resolve().isResolved()).toBe(true)
  })

  it('reads as Markdown with everything that was said', () => {
    const talked = conversation
      .with({ from: 'person', text: 'When were they written?', at: saidAt })
      .with({ from: 'agent', text: 'In March.', at: saidAt })

    expect(talked.text(null)).toBe(
      [
        '## 3 old files have no stage',
        'They were written before stages existed.',
        '**Can I delete these 3 files?** I need a yes, or the files that I have to keep.',
        'Person: When were they written?',
        'Agent: In March.',
      ].join('\n\n'),
    )
  })

  it('has its number in the heading when there are several', () => {
    expect(conversation.text(2)).toContain('## 2. 3 old files have no stage\n')
  })

  it('has an outcome without the context that the agent already knows', () => {
    const settled = conversation.with({ from: 'person', text: 'Yes, delete them.', at: saidAt })

    expect(settled.outcome()).toBe(
      '3 old files have no stage: Can I delete these 3 files?\nPerson: Yes, delete them.',
    )
  })
})
