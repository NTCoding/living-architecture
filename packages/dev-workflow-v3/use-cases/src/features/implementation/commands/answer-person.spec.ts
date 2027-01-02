import { describe, expect, it } from 'vitest'
import { AnswerPerson } from './answer-person'
import { agentThatAnswers, agentThatWaits, raised } from './__fixtures__/agent-test-fixtures'
import { agentWork } from './__fixtures__/feedback-test-fixtures'

const work = {
  ...agentWork,
  subject: 'issue-455',
  conversation: { ...raised('Which port?'), raisedBy: 'planner' },
  plan: null,
  words: 'What is the difference?',
  canDecide: true,
}

class ModelNotReachable extends Error {
  override readonly message = 'The model is not reachable.'
}

describe('AnswerPerson', () => {
  it('lets the agent that raised it answer without changing anything', async () => {
    const { runAgent, asked } = agentThatAnswers({ understood: 'question', answer: 'The cache.' })

    expect(await new AnswerPerson(runAgent).execute(work)).toStrictEqual({
      text: 'The cache.',
      isDecided: false,
    })
    expect(asked[0]).toMatchObject({ agentId: 'planner', access: 'read' })
  })

  it('shows the agent the conversation with the words of the person', async () => {
    const { runAgent, asked } = agentThatAnswers({ understood: 'question', answer: 'The cache.' })

    await new AnswerPerson(runAgent).execute(work)

    expect(asked[0]?.prompt).toMatch(
      /^<conversation>\n## Which port\?\n[^]*<person>\nWhat is the difference\?\n<\/person>/,
    )
  })

  it('shows the agent the plan that the conversation is about', async () => {
    const { runAgent, asked } = agentThatAnswers({ understood: 'question', answer: 'The cache.' })

    await new AnswerPerson(runAgent).execute({ ...work, plan: '### 1. Do it' })

    expect(asked[0]?.prompt).toContain('<plan>\n### 1. Do it\n</plan>')
  })

  it('knows when the person decided', async () => {
    const { runAgent } = agentThatAnswers({ understood: 'decision', answer: 'I use the old one.' })

    expect(await new AnswerPerson(runAgent).execute(work)).toStrictEqual({
      text: 'I use the old one.',
      isDecided: true,
    })
  })

  it('leaves the decision to the buttons when words can not settle it', async () => {
    const { runAgent, asked } = agentThatAnswers({ understood: 'decision', answer: 'Use it.' })

    const { isDecided } = await new AnswerPerson(runAgent).execute({ ...work, canDecide: false })

    expect(isDecided).toBe(false)
    expect(asked[0]?.prompt).toContain('tell them to use the button')
  })

  it('passes on what the agent still needs to know', async () => {
    expect(await new AnswerPerson(agentThatWaits).execute(work)).toStrictEqual({
      text: expect.stringContaining('## Which port?'),
      isDecided: false,
    })
  })

  it.each([
    [new ModelNotReachable(), 'The model is not reachable.'],
    ['no answer', 'no answer'],
  ])('tells the person why the agent could not answer: %s', async (reason, message) => {
    const answerPerson = new AnswerPerson(async () => await Promise.reject(reason))

    expect(await answerPerson.execute(work)).toStrictEqual({
      text: `I couldn't answer. ${message}`,
      isDecided: false,
    })
  })
})
