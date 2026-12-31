import { existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  EPIC_SLUG,
  loadWorkspace,
  openedIssues,
  seedTaskCreationEpic,
  type SeededTaskCreationEpic,
} from './__fixtures__/task-creation-epic'
import type { AgentConnectPass } from './agent-connect'
import { answerPathPrintedIn, runBridge, waitThatEndsTheRun } from './agent-connect-fixtures'
import { pendingIssueWorkOf } from './issue-work'
import { scriptedIssue } from './scripted-issue'
import { STAGE_INSTRUCTIONS_DIRECTORY } from './stage-instructions'

function connect(seeded: SeededTaskCreationEpic): Promise<AgentConnectPass> {
  return runBridge({
    argv: [
      '--artifacts-dir',
      seeded.artifactsDirectory,
      '--issue-tracker',
      'fixture',
      '--issues-file',
      seeded.issuesFilePath,
    ],
    environment: {},
    wait: waitThatEndsTheRun(),
  })
}

async function issueWaitingIn(seeded: SeededTaskCreationEpic): Promise<string> {
  const pending = pendingIssueWorkOf({
    epicSlug: EPIC_SLUG,
    workspace: await loadWorkspace(seeded.storage),
    stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
    paths: [],
  })
  return pending === undefined ? 'no issue waits' : scriptedIssue(pending.briefing)
}

async function afterAnswering(answer: 'the whole issue' | '# Only a title') {
  const seeded = await seedTaskCreationEpic()
  const answerPath = answerPathPrintedIn((await connect(seeded)).lines)
  writeFileSync(answerPath, answer === 'the whole issue' ? await issueWaitingIn(seeded) : answer)
  return { seeded, answerPath, pass: await connect(seeded) }
}

describe('runAgentConnect at task-creation', () => {
  it('asks for the issue of the first deliverable without one', async () => {
    const { lines } = await connect(await seedTaskCreationEpic())

    expect(lines.join('\n')).toContain('Write the GitHub issue for deliverable D1.1')
  })

  it('takes the issue in the markdown answer file of the epic', async () => {
    const seeded = await seedTaskCreationEpic()

    expect(answerPathPrintedIn((await connect(seeded)).lines)).toBe(
      path.join(seeded.artifactsDirectory, EPIC_SLUG, '.agent-answer.md'),
    )
  })

  it('opens the issue the agent wrote', async () => {
    const { seeded } = await afterAnswering('the whole issue')

    expect(openedIssues(seeded).map((issue) => issue.title)).toStrictEqual(['Build the store'])
  })

  it('asks for the issue of the next deliverable once one is open', async () => {
    const { pass } = await afterAnswering('the whole issue')

    expect(pass.lines.join('\n')).toContain('Write the GitHub issue for deliverable D1.2')
  })

  it('exits 1 with the part that is missing from the issue', async () => {
    const { pass } = await afterAnswering('# Only a title')

    expect(pass).toMatchObject({
      exitCode: 1,
      lines: [expect.stringContaining("The issue for D1.1 can't be opened yet")],
    })
  })

  it('keeps the answer file of a refused issue', async () => {
    const { answerPath } = await afterAnswering('# Only a title')

    expect(existsSync(answerPath)).toBe(true)
  })
})
