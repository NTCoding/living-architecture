/** What a person can do with a run that waits, as the run describes it. */
type WaitView = {
  readonly waitsFor: 'question' | 'stopped' | 'plan' | 'responses'
  readonly text: string
  readonly replies: readonly ('approve' | 'change' | 'answer' | 'continue')[]
  readonly refusal: string | null
}

/**
 * Shows what a run waits for.
 *
 * @riviere-role cli-output-formatter
 */
export function formatWait(wait: WaitView): string {
  return ['', headingOf(wait), '', wait.text, ''].join('\n')
}

/**
 * The question for a person at the terminal.
 *
 * @riviere-role cli-output-formatter
 */
export function formatPrompt(wait: Pick<WaitView, 'replies'>): string {
  return `\n${instructionFor(wait.replies)} Press Enter to leave the run waiting.\n> `
}

/**
 * Lists the commands that continue a run which is left waiting.
 *
 * @riviere-role cli-output-formatter
 */
export function formatWaysToReply(wait: WaitView, number: number): string {
  const resume = `pnpm factory resume ${String(number)}`
  return [
    ...(wait.refusal === null ? [] : [wait.refusal, '']),
    'The run waits for you.',
    '',
    ...wait.replies.map((reply) => wayTo(reply, resume)),
    `  Reply in a terminal:  pnpm factory chat ${String(number)}`,
  ].join('\n')
}

function headingOf(wait: WaitView): string {
  switch (wait.waitsFor) {
    case 'question':
      return 'An agent has a question for you:'
    case 'stopped':
      return 'An agent stopped before its work was done:'
    case 'plan':
      return 'The plan waits for you:'
    case 'responses':
      return 'The responses to the feedback wait for you:'
  }
}

function instructionFor(replies: WaitView['replies']): string {
  if (replies.includes('approve')) return 'Type approve or describe what has to change.'
  if (replies.includes('continue')) return 'Type continue or tell the agent what to do.'
  if (replies.includes('answer')) return 'Type your answer.'
  return 'Describe what you decide.'
}

function wayTo(reply: WaitView['replies'][number], resume: string): string {
  switch (reply) {
    case 'approve':
      return `  Approve:              ${resume} --approve`
    case 'change':
      return `  Ask for a change:     ${resume} --changes "what has to change"`
    case 'answer':
      return `  Answer:               ${resume} --answer "your answer"`
    case 'continue':
      return `  Continue:             ${resume}`
  }
}
