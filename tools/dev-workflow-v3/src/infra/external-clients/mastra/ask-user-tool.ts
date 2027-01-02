import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

const TEXT_SCHEMA = z.string().trim().min(1)

const RAISED_SCHEMA = z.object({
  conversations: z
    .array(
      z.object({
        kind: z
          .enum(['problem', 'idea', 'improvement'])
          .describe(
            'A problem stops your work. An idea or an improvement needs a decision of the person.',
          ),
        title: TEXT_SCHEMA.describe('What it is about, in a few words.'),
        context: TEXT_SCHEMA.describe(
          'What the person has to know to decide, in Markdown: what you found, why it matters and, when there are options, what each one leads to. Explain every name that you use. Show the code or the data when that makes it clearer.',
        ),
        request: TEXT_SCHEMA.describe('The one thing that you ask the person, as a question.'),
        needs: TEXT_SCHEMA.describe(
          'What you need from the person to carry on, such as a yes, one of the options or a file.',
        ),
      }),
    )
    .min(1),
})

/**
 * @riviere-role external-client-service
 */
export function createAskUserTool() {
  return createTool({
    id: 'ask-user',
    description:
      'Raise a problem, an idea or an improvement with the person when you cannot decide alone. They can ask you questions about it before they decide.',
    inputSchema: RAISED_SCHEMA,
    suspendSchema: RAISED_SCHEMA,
    execute: async (raised, context) => await context?.agent?.suspend(raised),
  })
}
