import { describe, expect, it } from 'vitest'
import { AgentRequestNotFoundError } from '@software-factory/planning-use-cases'
import { servedAndCompleted, type AgentRequestCompletion } from './agent-request-completion'

const ANSWERS_SENT_REQUEST = {
  epicSlug: 'waiting-on-you-queue',
  job: 'answers-sent',
  stage: 'problem-definition',
} as const

const DRAFTED = 'drafted problem-definition of waiting-on-you-queue'

class UnwritableEpicDirectoryError extends Error {
  constructor() {
    super('the epic directory could not be written')
    this.name = 'UnwritableEpicDirectoryError'
  }
}

function completionOf(
  execute: AgentRequestCompletion['completeAgentRequest']['execute'],
): AgentRequestCompletion {
  return { completeAgentRequest: { execute } }
}

describe('servedAndCompleted', () => {
  it('returns the completion line when the factory is waiting on the request', async () => {
    const completion = completionOf(async () => ({ agentRequests: [] }))

    expect(await servedAndCompleted(completion, ANSWERS_SENT_REQUEST, DRAFTED)).toStrictEqual(
      DRAFTED,
    )
  })

  it('appends the refusal notice when the factory is no longer waiting on the request', async () => {
    const completion = completionOf(async () => {
      throw new AgentRequestNotFoundError(
        'waiting-on-you-queue',
        'answers-sent',
        'problem-definition',
      )
    })

    expect(await servedAndCompleted(completion, ANSWERS_SENT_REQUEST, DRAFTED)).toStrictEqual(
      `${DRAFTED}, but the factory was not waiting on answers-sent for problem-definition`,
    )
  })

  it('rethrows errors other than AgentRequestNotFoundError', async () => {
    const completion = completionOf(async () => {
      throw new UnwritableEpicDirectoryError()
    })

    await expect(servedAndCompleted(completion, ANSWERS_SENT_REQUEST, DRAFTED)).rejects.toThrow(
      'the epic directory could not be written',
    )
  })
})
