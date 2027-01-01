/** What a person can do with a run that waits, as the run describes it. */
type WaitView = {
  readonly waitsFor: 'question' | 'stopped' | 'plan' | 'responses'
  readonly text: string
  readonly replies: readonly ('approve' | 'answer' | 'continue' | 'skip')[]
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
  return `\n${instructionFor(wait.replies)} Press Enter to leave the run paused.\n> `
}

/**
 * Lists the commands that continue a run which is left waiting.
 *
 * @riviere-role cli-output-formatter
 */
export function formatWaysToReply(wait: WaitView, number: number): string {
  const resume = `pnpm factory resume ${String(number)}`
  return [
    'The run is paused until you reply.',
    '',
    ...wait.replies.map((reply) => wayTo(reply, resume)),
    `  Reply in a terminal:  pnpm factory chat ${String(number)}`,
  ].join('\n')
}

function headingOf(wait: WaitView): string {
  switch (wait.waitsFor) {
    case 'question':
      return 'An agent needs your decision:'
    case 'stopped':
      return 'The run stopped before the work was done:'
    case 'plan':
      return 'The plan needs your approval:'
    case 'responses':
      return 'The responses to the review need your approval:'
  }
}

function instructionFor(replies: WaitView['replies']): string {
  if (replies.includes('approve')) return 'Type approve, ask something or say what has to change.'
  if (replies.includes('skip'))
    return 'Type continue, type skip to go on without it, or ask something.'
  if (replies.includes('continue')) return 'Type continue, ask something or say what to do.'
  return 'Type your answer, or ask something first.'
}

function wayTo(reply: WaitView['replies'][number], resume: string): string {
  switch (reply) {
    case 'approve':
      return `  Approve:              ${resume} --approve`
    case 'answer':
      return `  Answer or ask:        ${resume} --answer "your words"`
    case 'continue':
      return `  Continue:             ${resume}`
    case 'skip':
      return `  Go on without it:     ${resume} --skip`
  }
}
