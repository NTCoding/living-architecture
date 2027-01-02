/** @riviere-role published-language-enumeration */
export const CONVERSATION_KINDS = ['problem', 'idea', 'improvement', 'approval'] as const

/** @riviere-role published-language-enumeration-type */
export type ConversationKind = (typeof CONVERSATION_KINDS)[number]

/** @riviere-role published-language-enumeration */
export const CONVERSATION_SPEAKERS = ['person', 'agent'] as const

/** @riviere-role published-language-enumeration-type */
export type ConversationSpeaker = (typeof CONVERSATION_SPEAKERS)[number]

/** @riviere-role published-language-data-structure */
export interface ConversationMessage {
  readonly from: ConversationSpeaker
  readonly text: string
  readonly at: string
}

/**
 * Something that an agent raised, with everything that was said about it since.
 * @riviere-role published-language-data-structure
 */
export interface AgentConversation {
  readonly kind: ConversationKind
  readonly title: string
  /** The agent that raised it, or the factory itself. */
  readonly raisedBy: string
  /** What the person has to know, as Markdown. */
  readonly context: string
  /** The exact question or proposal. */
  readonly request: string
  /** What the person has to say so the agent can carry on. */
  readonly needs: string
  readonly messages: readonly ConversationMessage[]
  readonly resolved: boolean
  /** Only a conversation that takes a reply has the number that the reply goes to. */
  readonly number?: number | undefined
}
