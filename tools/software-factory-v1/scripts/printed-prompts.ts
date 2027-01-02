import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const PROMPTS_DIRECTORY = path.join('.factory', 'agent-prompts')

/**
 * Which prompt the agent has read for an answer file. The person can change the epic while the agent
 * is writing, and then the answer is for a prompt that the factory wouldn't print any more.
 * @riviere-role main
 */
export interface PrintedPrompts {
  readonly remember: (answerPath: string, prompt: string) => void
  readonly isNewest: (answerPath: string, prompt: string) => boolean
}

function fingerprintOf(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

/**
 * The prompts are remembered outside the planning directory, because a file in there would end up in
 * the pull request of the plan.
 * @riviere-role main
 */
export function printedPromptsIn(workingDirectory: string): PrintedPrompts {
  function recordPathOf(answerPath: string): string {
    return path.join(
      workingDirectory,
      PROMPTS_DIRECTORY,
      fingerprintOf(path.resolve(workingDirectory, answerPath)),
    )
  }
  return {
    remember: (answerPath, prompt) => {
      const recordPath = recordPathOf(answerPath)
      mkdirSync(path.dirname(recordPath), { recursive: true })
      writeFileSync(recordPath, fingerprintOf(prompt))
    },
    isNewest: (answerPath, prompt) => {
      const recordPath = recordPathOf(answerPath)
      return existsSync(recordPath) && readFileSync(recordPath, 'utf8') === fingerprintOf(prompt)
    },
  }
}
