import { existsSync } from 'node:fs'
import {
  CreateCommentThread,
  EpicRepository,
  ReplyToCommentThread,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import { afterEach, describe, expect, it } from 'vitest'
import { changeEpic } from './__fixtures__/changed-epic'
import type { AgentConnectPass } from './agent-connect'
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
const RESOLVED_THREAD_ID = 'th-settled'
const COMMENT_RAISED_SEED = { job: 'comment-raised', stage: 'problem-definition' } as const
const PERSON_WROTE = personMessage(
  'm-1',
  'It is the agent that waits, not the maintainer.',
  '2026-12-05T09:10:00.000Z',
)

function epicThatOnlyWaitsForAReply(): Promise<SeededEpic> {
  return seedCommentedEpic({
    agentRequests: [COMMENT_RAISED_SEED],
    threads: [
      commentThreadOf({ id: THREAD_ID, messages: [PERSON_WROTE] }),
      commentThreadOf({ id: RESOLVED_THREAD_ID, messages: [PERSON_WROTE], status: 'resolved' }),
    ],
  })
}

interface AnsweredComment {
  readonly seeded: SeededEpic
  readonly answerPath: string
  readonly pass: AgentConnectPass
}

async function replyTo(threadId: string, body: string): Promise<AnsweredComment> {
  const seeded = await epicThatOnlyWaitsForAReply()
  const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
  writeAnswer(answerPath, {
    readUntil: PERSON_WROTE.createdAt,
    reviewed: [],
    replies: [{ threadId, body }],
  })
  return { seeded, answerPath, pass: await runInDirectory(seeded.artifactsDirectory) }
}

function replyToTheOpenThread(): Promise<AnsweredComment> {
  return replyTo(THREAD_ID, 'Then the sentence names the agent, not the maintainer.')
}

function replyToTheResolvedThread(): Promise<AnsweredComment> {
  return replyTo(RESOLVED_THREAD_ID, 'Settled already.')
}

function epicWithAStageAndACommentThatWait(): Promise<SeededEpic> {
  return seedEpic({
    questions: [],
    job: 'comment-raised',
    threads: [commentThreadOf({ id: THREAD_ID, messages: [PERSON_WROTE] })],
  })
}

function epicsOf({ artifactsDirectory }: SeededEpic): EpicRepository {
  return new EpicRepository(new GitFilesystemPlanningStorageClient({ artifactsDirectory }))
}

async function writeNewComment(seeded: SeededEpic): Promise<void> {
  await new CreateCommentThread(epicsOf(seeded)).execute({
    epicSlug: EPIC_SLUG,
    docType: 'problem-definition',
    anchor: { quote: 'Maintainers', prefix: '', suffix: '', headingPath: 'The problem' },
    body: 'Which maintainers?',
    threadId: 'th-new',
  })
}

/** The person writes in the thread of the agent's reply and starts another one, before it is saved. */
async function replyThatCrossesTwoNewMessages(): Promise<AnsweredComment> {
  const seeded = await epicThatOnlyWaitsForAReply()
  const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
  await new ReplyToCommentThread(epicsOf(seeded)).execute({
    epicSlug: EPIC_SLUG,
    threadId: THREAD_ID,
    body: 'I mean the agent of the stage.',
    author: 'human',
  })
  await writeNewComment(seeded)
  writeAnswer(answerPath, {
    readUntil: PERSON_WROTE.createdAt,
    reviewed: [],
    replies: [{ threadId: THREAD_ID, body: 'Changed.' }],
  })
  return { seeded, answerPath, pass: await runInDirectory(seeded.artifactsDirectory) }
}

describe('runAgentConnect comment rounds', () => {
  afterEach(() => {
    removeTempDirectories()
  })

  it('prints the document of an open thread with the heading it is quoted under', async () => {
    const seeded = await epicThatOnlyWaitsForAReply()

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines[0]).toContain(
      `### ${THREAD_ID}, on the problem-definition document, quoted under "The problem"`,
    )
  })

  it('prints the message the person wrote in the thread', async () => {
    const seeded = await epicThatOnlyWaitsForAReply()

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines[0]).toContain(
      '- human (2026-12-05T09:10:00.000Z): It is the agent that waits, not the maintainer.',
    )
  })

  it('prints the answer file path of the epic last', async () => {
    const seeded = await epicThatOnlyWaitsForAReply()

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.exitCode).toBe(0)
    expect(pass.lines.at(-1)).toBe(answerFileLineOf(seeded.artifactsDirectory, EPIC_SLUG))
  })

  it('writes the reply of the agent to the thread it answers', async () => {
    const { seeded } = await replyToTheOpenThread()

    expect((await workspaceOf(seeded)).threads[0]?.messages).toStrictEqual([
      PERSON_WROTE,
      expect.objectContaining({
        author: 'agent',
        body: 'Then the sentence names the agent, not the maintainer.',
      }),
    ])
  })

  it('completes the comment-raised request once the reply is written', async () => {
    const { seeded } = await replyToTheOpenThread()

    expect((await workspaceOf(seeded)).agentRequests).toStrictEqual([])
  })

  it('removes the answer file once the reply is written', async () => {
    const { answerPath } = await replyToTheOpenThread()

    expect(existsSync(answerPath)).toBe(false)
  })

  it('prints nothing when no comment waits after it wrote the reply', async () => {
    const { pass } = await replyToTheOpenThread()

    expect(pass).toStrictEqual({ lines: [], exitCode: 0 })
  })

  it('exits 1 when the answer replies to a resolved thread', async () => {
    const { pass } = await replyToTheResolvedThread()

    expect(pass.exitCode).toBe(1)
    expect(pass.lines[0]).toBe(
      "Comment thread 'th-settled' is resolved, so the agent can't answer it any more.",
    )
  })

  it('prints the comments that wait when the answer replies to a resolved thread', async () => {
    const { pass } = await replyToTheResolvedThread()

    expect(pass.lines[1]).toContain(`### ${THREAD_ID}, on the problem-definition document`)
  })

  it('keeps the answer file that replies to a resolved thread', async () => {
    const { answerPath } = await replyToTheResolvedThread()

    expect(existsSync(answerPath)).toBe(true)
  })

  it('writes no message from an answer that replies to a resolved thread', async () => {
    const { seeded } = await replyToTheResolvedThread()

    const { threads } = await workspaceOf(seeded)
    expect(threads.map((thread) => thread.messages)).toStrictEqual([[PERSON_WROTE], [PERSON_WROTE]])
  })

  it('keeps the comment-raised request when the answer replies to a resolved thread', async () => {
    const { seeded } = await replyToTheResolvedThread()

    expect((await workspaceOf(seeded)).agentRequests).toStrictEqual([COMMENT_RAISED_SEED])
  })

  it('asks for the waiting stage of an epic before the comment on it', async () => {
    const seeded = await epicWithAStageAndACommentThatWait()

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines[0]).toContain(OPENING_QUESTIONS_PROMPT_LINE)
  })

  it('asks for the comment on an epic once its waiting stage is answered', async () => {
    const seeded = await epicWithAStageAndACommentThatWait()
    const first = await runInDirectory(seeded.artifactsDirectory)
    writeAnswer(answerPathPrintedIn(first.lines), OPENING_ROUND_ANSWER)

    const second = await runInDirectory(seeded.artifactsDirectory)

    expect(second.lines[0]).toContain(COMMENT_PROMPT_LINE)
    expect(second.lines.at(-1)).toBe(answerFileLineOf(seeded.artifactsDirectory, EPIC_SLUG))
  })

  it('prints a comment that the person wrote while the agent was writing a reply', async () => {
    const seeded = await epicThatOnlyWaitsForAReply()
    const first = await runInDirectory(seeded.artifactsDirectory)
    await writeNewComment(seeded)
    writeAnswer(answerPathPrintedIn(first.lines), {
      readUntil: PERSON_WROTE.createdAt,
      reviewed: [],
      replies: [{ threadId: THREAD_ID, body: 'Changed.' }],
    })

    const second = await runInDirectory(seeded.artifactsDirectory)

    expect(second.lines[0]).toContain('### th-new, on the problem-definition document')
    expect((await workspaceOf(seeded)).agentRequests).toStrictEqual([COMMENT_RAISED_SEED])
  })

  it('prints every new message when the person wrote again in the same thread', async () => {
    const { seeded, pass } = await replyThatCrossesTwoNewMessages()

    expect(pass.exitCode).toBe(1)
    expect(pass.lines[0]).toContain(`The person wrote again in ${THREAD_ID}`)
    expect(pass.lines[1]).toMatch(/I mean the agent of the stage\.[\s\S]*Which maintainers\?/u)
    expect(pass.lines.at(-1)).toBe(answerFileLineOf(seeded.artifactsDirectory, EPIC_SLUG))
  })

  it('saves nothing of a reply to an older message', async () => {
    const { seeded } = await replyThatCrossesTwoNewMessages()

    const { threads, agentRequests } = await workspaceOf(seeded)
    expect(threads.flatMap(({ messages }) => messages.map(({ author }) => author))).not.toContain(
      'agent',
    )
    expect(agentRequests).toStrictEqual([COMMENT_RAISED_SEED])
  })

  it('prints the prompt of a stage that began while the agent was writing a reply', async () => {
    const seeded = await epicThatOnlyWaitsForAReply()
    const first = await runInDirectory(seeded.artifactsDirectory)
    await changeEpic(seeded, (record) => ({
      ...record,
      questions: [],
      agentRequests: [...record.agentRequests, { job: 'stage-moved', stage: 'problem-definition' }],
      documents: record.documents.map((document) => ({ ...document, status: 'missing' })),
    }))
    writeAnswer(answerPathPrintedIn(first.lines), {
      readUntil: PERSON_WROTE.createdAt,
      reviewed: [],
      replies: [{ threadId: THREAD_ID, body: 'Changed.' }],
    })

    const second = await runInDirectory(seeded.artifactsDirectory)

    expect(second.exitCode).toBe(1)
    expect(second.lines[0]).toContain('Your answer is for an older prompt.')
    expect(second.lines[1]).toContain(OPENING_QUESTIONS_PROMPT_LINE)
  })
})
