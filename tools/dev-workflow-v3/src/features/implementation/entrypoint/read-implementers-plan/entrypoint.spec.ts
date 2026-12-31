import { describe, expect, it, vi } from 'vitest'
import { WrittenPlan } from '@living-architecture/dev-workflow-v3-use-cases/queries/written-plan'
import { createReadImplementersPlanCommand } from './entrypoint'
import { formatPlan } from './format-plan'

async function shown(output: unknown) {
  const writeTextOutput = vi.fn()
  const saved = {
    runId: 'issue-600',
    steps: [{ id: 'draft-plan', output }],
    suspendPayload: null,
  }
  await createReadImplementersPlanCommand({
    readPlan: { execute: async () => WrittenPlan.from(600, [saved]) },
    formatPlan,
    writeTextOutput,
  }).parseAsync(['node', 'factory', '600'])
  return writeTextOutput
}

describe('read-implementers-plan', () => {
  it('prints the plan', async () => {
    expect(await shown({ planMarkdown: '### 1. Do it' })).toHaveBeenCalledWith({
      text: '### 1. Do it',
      exitCode: 0,
    })
  })

  it('admits that there is no plan yet', async () => {
    expect(await shown(undefined)).toHaveBeenCalledWith({
      text: "Issue 600 doesn't have a plan yet.",
      exitCode: 0,
    })
  })
})
