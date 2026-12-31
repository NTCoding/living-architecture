import { readGitPrdQuestionsFiles } from '@software-factory/planning-use-cases/node'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  commandsOf,
  DRAFT_TO_COMMENT_ON,
  EPIC_SLUG,
  followedUpQuestions,
  openedQuestions,
  PROPOSED_SENTENCE,
  seedStage,
  STAGE_DIRECTORY,
  unansweredQuestions,
  workspaceOf,
  writingDrafting,
  type SeededStage,
} from './__fixtures__/seeded-stage'
import { scriptedStageWriting } from './scripted-stage-writing'
import { nextStageMove, standInThinkingAt, type StageThinking } from './stage-work'
import type { StageWriting } from './stage-writing'

const ALREADY_THOUGHT_OVER: StageThinking = { hasThoughtLongEnough: () => true }

async function moveOf(
  seeded: SeededStage,
  input: { readonly thinking: StageThinking; readonly stageWriting?: StageWriting },
): Promise<string | undefined> {
  return nextStageMove({
    epicSlug: EPIC_SLUG,
    workspace: await workspaceOf(seeded),
    commands: commandsOf(seeded),
    stageWriting: input.stageWriting ?? scriptedStageWriting(),
    thinking: input.thinking,
    paths: [],
  })
}

function thinkingAt(nowIso: string): StageThinking {
  return standInThinkingAt(Date.parse(nowIso))
}

async function questionsWrittenFor(seeded: SeededStage) {
  const files = await readGitPrdQuestionsFiles(path.join(seeded.artifactsDirectory, EPIC_SLUG))
  return files[0]
}

async function draftThatIsCommentedOn(): Promise<SeededStage> {
  const seeded = await seedStage(STAGE_DIRECTORY, [followedUpQuestions()], 'answers-sent')
  await moveOf(seeded, {
    thinking: ALREADY_THOUGHT_OVER,
    stageWriting: writingDrafting(DRAFT_TO_COMMENT_ON),
  })
  return seeded
}

describe('nextStageMove', () => {
  it('asks the opening round of a stage without any thinking time', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [])

    expect(await moveOf(seeded, { thinking: thinkingAt('2026-12-04T09:05:00.000Z') })).toBe(
      `asked ${STAGE_DIRECTORY} of ${EPIC_SLUG} its opening round`,
    )
  })

  it('writes the four questions of the opening round to the epic', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [])

    await moveOf(seeded, { thinking: ALREADY_THOUGHT_OVER })

    expect((await questionsWrittenFor(seeded))?.questions).toHaveLength(4)
  })

  it('returns undefined when it starts to think about the follow-up round', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [openedQuestions()], 'answers-sent')

    expect(
      await moveOf(seeded, { thinking: thinkingAt('2026-12-04T09:05:00.000Z') }),
    ).toBeUndefined()
  })

  it('asks the follow-up round once it has thought for four seconds', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [openedQuestions()], 'answers-sent')
    await moveOf(seeded, { thinking: thinkingAt('2026-12-04T09:05:00.000Z') })

    expect(await moveOf(seeded, { thinking: thinkingAt('2026-12-04T09:05:04.000Z') })).toBe(
      `asked ${STAGE_DIRECTORY} of ${EPIC_SLUG} a second round`,
    )
  })

  it('asks the opening round of a stage that follows an approved document', async () => {
    const seeded = await seedStage('solution-exploration', [])

    expect(await moveOf(seeded, { thinking: ALREADY_THOUGHT_OVER })).toBe(
      `asked solution-exploration of ${EPIC_SLUG} its opening round`,
    )
  })

  it('writes a first attempt for a stage that follows an approved document', async () => {
    const seeded = await seedStage('solution-exploration', [])

    await moveOf(seeded, { thinking: ALREADY_THOUGHT_OVER })

    expect((await questionsWrittenFor(seeded))?.firstAttempt).toBeDefined()
  })

  it('returns undefined while the person has questions to answer', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [unansweredQuestions()])

    expect(await moveOf(seeded, { thinking: ALREADY_THOUGHT_OVER })).toBeUndefined()
  })

  it('drafts the stage when the writer has no follow-up question', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [openedQuestions()])

    const line = await moveOf(seeded, {
      thinking: ALREADY_THOUGHT_OVER,
      stageWriting: { ...scriptedStageWriting(), followUpQuestions: async () => [] },
    })

    expect(line).toContain(`drafted ${STAGE_DIRECTORY} of ${EPIC_SLUG}`)
  })

  it('returns a line about the wording it proposed for the draft', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [followedUpQuestions()], 'answers-sent')

    const line = await moveOf(seeded, {
      thinking: ALREADY_THOUGHT_OVER,
      stageWriting: writingDrafting(DRAFT_TO_COMMENT_ON),
    })

    expect(line).toBe(`drafted ${STAGE_DIRECTORY} of ${EPIC_SLUG} and proposed a wording`)
  })

  it('writes one agent comment on the sentence it proposes a wording for', async () => {
    const { threads } = await workspaceOf(await draftThatIsCommentedOn())

    expect(threads.map((thread) => thread.anchor.quote)).toStrictEqual([PROPOSED_SENTENCE])
    expect(threads[0]?.messages.map((message) => message.author)).toStrictEqual(['agent'])
  })

  it('records the wording it proposes as a proposed agent edit', async () => {
    const { agentEdits } = await workspaceOf(await draftThatIsCommentedOn())

    expect(agentEdits.map((edit) => edit.kind)).toStrictEqual(['proposed'])
  })
})
