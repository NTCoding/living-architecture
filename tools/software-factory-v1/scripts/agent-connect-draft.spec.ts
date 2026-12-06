import { existsSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import {
  DRAFT_ANSWER_PROMPT_LINE,
  DRAFT_MARKDOWN,
  EPIC_SLUG,
  PRODUCED_DOC_TYPE,
  STAGE_DIRECTORY,
  answerPathPrintedIn,
  documentAnswerFileLineIn,
  followedUpQuestions,
  removeTempDirectories,
  runInDirectory,
  seedEpic,
  workspaceOf,
  writeAnswer,
  writeDocument,
} from './agent-connect-fixtures'

describe('runAgentConnect draft rounds', () => {
  afterEach(() => {
    removeTempDirectories()
  })

  it('asks a stage that waits for its draft to answer in the markdown file', async () => {
    const seeded = await seedEpic({ questions: [followedUpQuestions()], job: 'answers-sent' })

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines.at(-1)).toBe(documentAnswerFileLineIn(seeded.artifactsDirectory, EPIC_SLUG))
    expect(pass.lines.at(-1)?.endsWith('.agent-answer.md')).toBe(true)
  })

  it('asks a stage that waits for its draft for the document itself, as markdown', async () => {
    const seeded = await seedEpic({ questions: [followedUpQuestions()], job: 'answers-sent' })

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines[0]).toContain(DRAFT_ANSWER_PROMPT_LINE)
    expect(pass.lines[0]).not.toContain('{"draft":')
  })

  it('refuses a draft answered as JSON, naming the file the markdown belongs in', async () => {
    const seeded = await seedEpic({ questions: [followedUpQuestions()], job: 'answers-sent' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeAnswer(answerPath, { draft: DRAFT_MARKDOWN })

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass).toStrictEqual({
      lines: [
        `The answer in ${answerPath} is JSON, and a draft is the document itself as markdown: write the markdown into that file, with no JSON around it.`,
      ],
      exitCode: 1,
    })
  })

  it('leaves a draft it refused where the agent wrote it, and the document unwritten', async () => {
    const seeded = await seedEpic({ questions: [followedUpQuestions()], job: 'answers-sent' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeDocument(answerPath, '# A board nobody can read\n\nNo section decides anything.\n')

    await runInDirectory(seeded.artifactsDirectory)

    expect(existsSync(answerPath)).toBe(true)
    const workspace = await workspaceOf(seeded)
    expect(
      workspace.documents.find((document) => document.docType === PRODUCED_DOC_TYPE),
    ).toMatchObject({ status: 'missing' })
  })

  it('prints a refused draft as the markdown the person would read, line by line', async () => {
    const seeded = await seedEpic({ questions: [followedUpQuestions()], job: 'answers-sent' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    const refusedDraft = '# A board nobody can read\n\nOne paragraph, and no section heading.\n'
    writeDocument(answerPath, refusedDraft)

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.exitCode).toBe(1)
    expect(pass.lines).toStrictEqual([
      `The draft the model wrote for ${STAGE_DIRECTORY} could not be read. Its reply was:\n\n${refusedDraft}`,
    ])
    expect(pass.lines[0]).toContain('\nOne paragraph, and no section heading.')
    expect(pass.lines[0]).not.toContain('\\n')
  })
})
