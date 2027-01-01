import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

const TEXT_SCHEMA = z.string().trim().min(1)

const QUESTION_SCHEMA = z.object({
  question: TEXT_SCHEMA.describe('The decision that you need, as one short question.'),
  situation: TEXT_SCHEMA.describe(
    'Two to four short sentences for a person who has not read the code: what you were working on, what you found, and why you cannot decide alone. Explain every name that you use.',
  ),
  options: z
    .array(
      z.object({
        choice: TEXT_SCHEMA.describe('What you would do, in a few words.'),
        consequence: TEXT_SCHEMA.describe('What it leads to, good and bad, in one sentence.'),
      }),
    )
    .describe('Every option that would work. Empty when only the person can name one.'),
  recommendation: TEXT_SCHEMA.nullable().describe(
    'The option that you would choose and the reason, or null when you have no preference.',
  ),
})

/**
 * @riviere-role external-client-service
 */
export function createAskUserTool() {
  return createTool({
    id: 'ask-user',
    description: 'Ask the person when you cannot decide alone. They see only what you write here.',
    inputSchema: QUESTION_SCHEMA,
    outputSchema: z.object({ answer: z.string() }),
    suspendSchema: QUESTION_SCHEMA,
    resumeSchema: z.object({ answer: z.string() }),
    execute: async (question, context) => {
      const agentContext = context?.agent
      const answer = answerOf(agentContext?.resumeData)
      if (answer === null) return await agentContext?.suspend(question)
      return answer
    },
  })
}

/**
 * Reads the answer the person gave when the run resumed.
 *
 * @riviere-role external-client-service
 */
export function answerOf(resumeData: unknown): { readonly answer: string } | null {
  if (typeof resumeData === 'object' && resumeData !== null && 'answer' in resumeData) {
    const answer: unknown = resumeData['answer']
    if (typeof answer === 'string') return { answer }
  }
  return null
}
