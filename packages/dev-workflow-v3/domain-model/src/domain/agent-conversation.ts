import { z } from 'zod'

const TEXT_SCHEMA = z.string().trim().min(1)

const RAISED = {
  kind: z.enum(['problem', 'idea', 'improvement', 'approval']),
  title: TEXT_SCHEMA,
  context: TEXT_SCHEMA,
  request: TEXT_SCHEMA,
  needs: TEXT_SCHEMA,
}

const RAISED_TOGETHER_SCHEMA = z.object({ conversations: z.array(z.object(RAISED)).min(1) })

const MESSAGE_SCHEMA = z.object({
  from: z.enum(['person', 'agent']),
  text: TEXT_SCHEMA,
  at: TEXT_SCHEMA,
})

const CONVERSATION_SCHEMA = z.object({
  ...RAISED,
  raisedBy: TEXT_SCHEMA,
  messages: z.array(MESSAGE_SCHEMA).default([]),
  resolved: z.boolean().default(false),
})

type WrittenConversation = Readonly<z.infer<typeof CONVERSATION_SCHEMA>>

type Message = Readonly<z.infer<typeof MESSAGE_SCHEMA>>

/**
 * Something that an agent raised because it can't decide alone. The person can ask about it until
 * they know enough to decide.
 *
 * @riviere-role value-object
 */
export class AgentConversation {
  declare private readonly brand: 'AgentConversation'

  private constructor(private readonly written: WrittenConversation) {}

  static parse(value: unknown): AgentConversation {
    return new AgentConversation(CONVERSATION_SCHEMA.parse(value))
  }

  /** The conversation, or null when the value isn't a complete one. */
  static parseIfKnown(value: unknown): AgentConversation | null {
    const conversation = CONVERSATION_SCHEMA.safeParse(value)
    return conversation.success ? new AgentConversation(conversation.data) : null
  }

  /** Everything that an agent raised at once, or null when any part of it is missing. */
  static parseRaised(value: unknown, raisedBy: string): readonly AgentConversation[] | null {
    const raised = RAISED_TOGETHER_SCHEMA.safeParse(value)
    if (!raised.success) return null
    return raised.data.conversations.map((each) => AgentConversation.parse({ ...each, raisedBy }))
  }

  isResolved(): boolean {
    return this.written.resolved
  }

  /** The agent that talks with the person about it. Nobody else raised what the factory raised. */
  answeredBy(): string {
    return this.written.raisedBy === 'factory' ? 'implementer' : this.written.raisedBy
  }

  /** Whether the person said something in their own words. */
  wasDiscussed(): boolean {
    return this.written.messages.some((message) => message.from === 'agent')
  }

  with(message: Message): AgentConversation {
    return AgentConversation.parse({
      ...this.written,
      messages: [...this.written.messages, message],
    })
  }

  resolve(): AgentConversation {
    return AgentConversation.parse({ ...this.written, resolved: true })
  }

  /** The whole conversation as Markdown, with its number when there are several. */
  text(number: number | null): string {
    const { title, context, request, needs, messages } = this.written
    const heading = number === null ? title : `${String(number)}. ${title}`
    return [`## ${heading}`, context, `**${request}** ${needs}`, ...messages.map(lineOf)].join(
      '\n\n',
    )
  }

  /** What was asked and said, for an agent that already knows the context. */
  outcome(): string {
    const { title, request, messages } = this.written
    return [`${title}: ${request}`, ...messages.map(lineOf)].join('\n')
  }

  toJSON(): WrittenConversation {
    return this.written
  }
}

function lineOf(message: Message): string {
  switch (message.from) {
    case 'person':
      return `Person: ${message.text}`
    case 'agent':
      return `Agent: ${message.text}`
  }
}
