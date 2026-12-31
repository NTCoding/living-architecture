import { describe, expect, it } from 'vitest'
import {
  commandsOf,
  DRAFT_TO_COMMENT_ON,
  EPIC_SLUG,
  followedUpQuestions,
  pendingStageWorkIn,
  seedStage,
  STAGE_DIRECTORY,
  workspaceOf,
  writingDrafting,
} from './__fixtures__/seeded-stage'
import { writeStageMove } from './stage-work'

async function writeTheDraftOfTheAgent() {
  const seeded = await seedStage(STAGE_DIRECTORY, [followedUpQuestions()], 'answers-sent')
  const line = await writeStageMove({
    pending: await pendingStageWorkIn(seeded),
    commands: commandsOf(seeded),
    stageWriting: writingDrafting(DRAFT_TO_COMMENT_ON),
  })
  return { line, workspace: await workspaceOf(seeded) }
}

describe('writeStageMove', () => {
  it('returns a line about the stage it drafted', async () => {
    const { line } = await writeTheDraftOfTheAgent()

    expect(line).toBe(`drafted ${STAGE_DIRECTORY} of ${EPIC_SLUG}`)
  })

  it('writes the draft of the agent unchanged', async () => {
    const { workspace } = await writeTheDraftOfTheAgent()

    expect(workspace.documents.find((document) => document.status === 'draft')?.markdown).toBe(
      DRAFT_TO_COMMENT_ON,
    )
  })

  it('adds no comment to the draft of the agent', async () => {
    const { workspace } = await writeTheDraftOfTheAgent()

    expect(workspace.threads).toStrictEqual([])
    expect(workspace.agentEdits).toStrictEqual([])
  })
})
