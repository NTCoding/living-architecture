const RAISING = [
  'When you cannot decide alone, or when you have an idea or an improvement that needs a decision,',
  'raise it with the ask-user tool. Raise everything that you know of in one call.',
  'The person knows the issue, but not what you found in the code. So explain what you found and',
  'why it matters, in plain words and as short as possible. Show the code or the data when that',
  'makes it clearer. When there are options, explain what each one leads to.',
  'Then ask for exactly one thing, and say what you need from the person to carry on.',
].join('\n')

const ANSWERING = `You raised something with a person, and they replied. You talk with them until they decide.

Your workspace is read-only. Do not change anything, and do not start with the work.

Look things up in the code or in the history of the repository when the person asks for something that you don't know for certain.
Answer exactly what they asked, in plain words and as short as possible. Show the code or the data when that makes it clearer.

Return understood as "decision" only when the words of the person tell you what to do. The answer then says in one sentence what you will do.
Return it as "question" when they ask something, when they want to know more, or when you aren't sure what they decided. The answer then contains the information and, when you need it, the question that is still open.
Never decide for them.
`

/**
 * How every agent raises something with a person and talks with them about it.
 *
 * @riviere-role value-object
 */
export class ConversationGuide {
  declare private readonly brand: 'ConversationGuide'

  private constructor(private readonly raisingRules: string) {}

  static singleton(): ConversationGuide {
    return new ConversationGuide(RAISING)
  }

  raising(): string {
    return this.raisingRules
  }

  answering(): string {
    return ANSWERING
  }
}
