import { AgentConversation } from '@living-architecture/dev-workflow-v3-domain-model'
import { describe, expect, it } from 'vitest'
import { createAskUserTool } from './ask-user-tool'

const raised = {
  conversations: [
    {
      kind: 'problem' as const,
      title: 'The repository has two libraries',
      context: 'Both do the same. Only the newest one is maintained.',
      request: 'Which library do I use?',
      needs: 'I need one of them.',
    },
  ],
}

async function suspendedWith(): Promise<unknown[]> {
  const suspended: unknown[] = []
  await createAskUserTool().execute?.(raised, {
    agent: {
      agentId: 'implementer',
      toolCallId: 'call-1',
      messages: [],
      suspend: async (payload) => {
        suspended.push(payload)
      },
    },
    observe: {
      span: async <T>(_name: string, fn: () => Promise<T> | T) => await fn(),
      log: () => undefined,
    },
  })
  return suspended
}

describe('createAskUserTool', () => {
  it('stops the agent with everything that it raised', async () => {
    expect(await suspendedWith()).toStrictEqual([raised])
  })

  it('stops with what the run knows how to show', async () => {
    const [payload] = await suspendedWith()

    expect(
      AgentConversation.parseRaised(payload, 'implementer')?.map((each) => each.text(null)),
    ).toStrictEqual([
      [
        '## The repository has two libraries',
        'Both do the same. Only the newest one is maintained.',
        '**Which library do I use?** I need one of them.',
      ].join('\n\n'),
    ])
  })
})
