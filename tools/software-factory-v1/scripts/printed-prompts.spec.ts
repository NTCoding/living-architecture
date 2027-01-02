import { afterEach, describe, expect, it } from 'vitest'
import { makeTempDir, removeTempDirectories } from './agent-connect-fixtures'
import { printedPromptsIn } from './printed-prompts'

const ANSWER_PATH = 'artifacts/planning/PRDs/an-epic/.agent-answer.md'

describe('printedPromptsIn', () => {
  afterEach(() => {
    removeTempDirectories()
  })

  it('knows the newest prompt in the next run', () => {
    const workingDirectory = makeTempDir('sf-printed-prompts-')
    printedPromptsIn(workingDirectory).remember(ANSWER_PATH, 'Write the PRD.')

    expect(printedPromptsIn(workingDirectory).isNewest(ANSWER_PATH, 'Write the PRD.')).toBe(true)
  })

  it('knows that a prompt has changed since it was printed', () => {
    const prompts = printedPromptsIn(makeTempDir('sf-printed-prompts-'))
    prompts.remember(ANSWER_PATH, 'Write the PRD.')

    expect(prompts.isNewest(ANSWER_PATH, 'Write the PRD. The problem is different now.')).toBe(
      false,
    )
  })

  it('knows that no prompt was printed for an answer file', () => {
    const prompts = printedPromptsIn(makeTempDir('sf-printed-prompts-'))

    expect(prompts.isNewest(ANSWER_PATH, 'Write the PRD.')).toBe(false)
  })
})
