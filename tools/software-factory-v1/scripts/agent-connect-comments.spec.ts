import { existsSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import {
  answerFileLineOf,
  answerPathPrintedIn,
  COMMENT_PROMPT_LINE,
  commentThreadOf,
  EPIC_SLUG,
  OPENING_QUESTIONS_PROMPT_LINE,
  OPENING_ROUND_ANSWER,
  personMessage,
  removeTempDirectories,
  runInDirectory,
  seedCommentedEpic,
  seedEpic,
  workspaceOf,
  writeAnswer,
  type SeededEpic,
} from './agent-connect-fixtures'

const THREAD_ID = 'th-wrong'
const COMMENT_RAISED_SEED = { job: 'comment-raised', stage: 'problem-definition' } as const
const PERSON_WROTE = personMessage(
  'm-1',
  'It is the agent that waits, not the maintainer.',
  '2026-12-05T09:10:00.000Z',
)
const COMMENT_REPLY_ANSWER = {
  replies: [
    { threadId: THREAD_ID, body: 'Then the sentence names the agent, not the maintainer.' },
  ],
}

/**
 * A comment the person left on the draft, and nothing else about the epic waiting on the agent: the
 * bridge has one thing to serve, which is the whole point of the run it answers.
 */
function seededComment(): Promise<SeededEpic> {
  return seedCommentedEpic({
    agentRequests: [COMMENT_RAISED_SEED],
    threads: [commentThreadOf({ id: THREAD_ID, messages: [PERSON_WROTE] })],
  })
}

describe('runAgentConnect comment rounds', () => {
  afterEach(() => {
    removeTempDirectories()
  })

  it('prints the comment prompt when the epic waits on the person to answer a comment', async () => {
    const seeded = await seededComment()

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.exitCode).toBe(0)
    expect(pass.lines.at(-1)).toBe(answerFileLineOf(seeded.artifactsDirectory, EPIC_SLUG))
    expect(pass.lines[0]).toContain(
      `### ${THREAD_ID}, on the problem-definition document, quoted under "The problem"`,
    )
    expect(pass.lines[0]).toContain(
      '- human (2026-12-05T09:10:00.000Z): It is the agent that waits, not the maintainer.',
    )
  })

  it('writes the replies beside their threads and completes the request, ending with nothing to say', async () => {
    const seeded = await seededComment()
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeAnswer(answerPath, COMMENT_REPLY_ANSWER)

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass).toStrictEqual({ lines: [], exitCode: 0 })
    expect(existsSync(answerPath)).toBe(false)
    const workspace = await workspaceOf(seeded)
    expect(workspace.threads[0]?.messages).toStrictEqual([
      PERSON_WROTE,
      expect.objectContaining({
        author: 'agent',
        body: 'Then the sentence names the agent, not the maintainer.',
      }),
    ])
    expect(workspace.agentRequests).toStrictEqual([])
  })

  it('refuses a reply to a resolved thread, leaving the answer file where it is', async () => {
    const seeded = await seedCommentedEpic({
      agentRequests: [COMMENT_RAISED_SEED],
      threads: [
        commentThreadOf({ id: THREAD_ID, messages: [PERSON_WROTE] }),
        commentThreadOf({ id: 'th-settled', messages: [PERSON_WROTE], status: 'resolved' }),
      ],
    })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeAnswer(answerPath, {
      replies: [{ threadId: 'th-settled', body: 'Settled already.' }],
    })

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass).toStrictEqual({
      lines: ['Thread th-settled is resolved, so it takes no reply and nothing was written.'],
      exitCode: 1,
    })
    expect(existsSync(answerPath)).toBe(true)
    const workspace = await workspaceOf(seeded)
    expect(workspace.threads[0]?.messages).toStrictEqual([PERSON_WROTE])
    expect(workspace.agentRequests).toStrictEqual([COMMENT_RAISED_SEED])
  })

  it('puts a stage that waits before the comment on the same epic, and asks for the comment once the stage is answered', async () => {
    const seeded = await seedEpic({
      questions: [],
      job: 'comment-raised',
      threads: [commentThreadOf({ id: THREAD_ID, messages: [PERSON_WROTE] })],
    })
    const first = await runInDirectory(seeded.artifactsDirectory)

    expect(first.lines[0]).toContain(OPENING_QUESTIONS_PROMPT_LINE)

    writeAnswer(answerPathPrintedIn(first.lines), OPENING_ROUND_ANSWER)
    const second = await runInDirectory(seeded.artifactsDirectory)

    expect(second.lines[0]).toContain(COMMENT_PROMPT_LINE)
    expect(second.lines.at(-1)).toBe(answerFileLineOf(seeded.artifactsDirectory, EPIC_SLUG))
  })
})
