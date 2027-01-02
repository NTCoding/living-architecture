import { existsSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { changeEpic } from './__fixtures__/changed-epic'
import type { AgentConnectPass } from './agent-connect'
import {
  DRAFT_ANSWER_PROMPT_LINE,
  DRAFT_MARKDOWN,
  EPIC_SLUG,
  PRODUCED_DOC_TYPE,
  STAGE_DIRECTORY,
  WAITING_EPIC_SEED,
  WAITING_EPIC_SLUG,
  answerFileLineOf,
  answerPathPrintedIn,
  documentAnswerFileLineIn,
  followedUpQuestions,
  removeTempDirectories,
  runInDirectory,
  seedEpic,
  seedEpicIn,
  workspaceOf,
  writeAnswer,
  writeDocument,
  type SeededEpic,
} from './agent-connect-fixtures'

const OLDER_PROMPT_LINE =
  'Your answer is for an older prompt. Nothing was saved. This is the work as it is now. Read it, then correct your answer.'
const DRAFT_WITHOUT_A_SECTION =
  '# A board nobody can read\n\nOne paragraph, and no section heading.\n'

function stageThatWaitsForItsDraft(): Promise<SeededEpic> {
  return seedEpic({ questions: [followedUpQuestions()], job: 'answers-sent' })
}

interface AnsweredDraft {
  readonly seeded: SeededEpic
  readonly answerPath: string
  readonly pass: AgentConnectPass
}

async function answerWithTheDraft(markdown: string): Promise<AnsweredDraft> {
  const seeded = await stageThatWaitsForItsDraft()
  const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
  writeDocument(answerPath, markdown)
  await seedEpicIn(seeded.artifactsDirectory, WAITING_EPIC_SEED)
  return { seeded, answerPath, pass: await runInDirectory(seeded.artifactsDirectory) }
}

async function draftForAnEpicThatChanged(): Promise<AnsweredDraft> {
  const seeded = await stageThatWaitsForItsDraft()
  const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
  await changeEpic(seeded, (record) => ({
    ...record,
    epic: { ...record.epic, summary: 'The wait is now an hour.' },
  }))
  writeDocument(answerPath, DRAFT_MARKDOWN)
  return { seeded, answerPath, pass: await runInDirectory(seeded.artifactsDirectory) }
}

async function producedDocumentOf(seeded: SeededEpic) {
  const { documents } = await workspaceOf(seeded)
  return documents.find((document) => document.docType === PRODUCED_DOC_TYPE)
}

describe('runAgentConnect draft rounds', () => {
  afterEach(() => {
    removeTempDirectories()
  })

  it('asks for the draft of a stage in a markdown file', async () => {
    const seeded = await stageThatWaitsForItsDraft()

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines.at(-1)).toBe(documentAnswerFileLineIn(seeded.artifactsDirectory, EPIC_SLUG))
    expect(pass.lines.at(-1)).toMatch(/\.agent-answer\.md$/)
  })

  it('asks for the document itself as markdown', async () => {
    const seeded = await stageThatWaitsForItsDraft()

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines[0]).toContain(DRAFT_ANSWER_PROMPT_LINE)
    expect(pass.lines[0]).not.toContain('{"draft":')
  })

  it('writes the draft to the document of the stage unchanged', async () => {
    const { seeded } = await answerWithTheDraft(DRAFT_MARKDOWN)

    expect(await producedDocumentOf(seeded)).toMatchObject({
      status: 'draft',
      markdown: DRAFT_MARKDOWN,
    })
  })

  it('removes the answer file after it wrote the draft', async () => {
    const { answerPath } = await answerWithTheDraft(DRAFT_MARKDOWN)

    expect(existsSync(answerPath)).toBe(false)
  })

  it('completes the request of the stage whose draft it wrote', async () => {
    const { seeded } = await answerWithTheDraft(DRAFT_MARKDOWN)

    expect((await workspaceOf(seeded)).agentRequests).toStrictEqual([])
  })

  it('adds no comment to the draft it wrote', async () => {
    const { seeded } = await answerWithTheDraft(DRAFT_MARKDOWN)

    const workspace = await workspaceOf(seeded)
    expect(workspace.threads).toHaveLength(0)
    expect(workspace.agentEdits).toHaveLength(0)
  })

  it('prints the prompt of the next waiting stage after it wrote the draft', async () => {
    const { seeded, pass } = await answerWithTheDraft(DRAFT_MARKDOWN)

    expect(pass.lines.at(1)).toBe(answerFileLineOf(seeded.artifactsDirectory, WAITING_EPIC_SLUG))
  })

  it('exits 1 when the draft is answered as JSON', async () => {
    const seeded = await stageThatWaitsForItsDraft()
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeAnswer(answerPath, { draft: DRAFT_MARKDOWN })

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.exitCode).toBe(1)
    expect(pass.lines[0]).toBe(
      `The answer in ${answerPath} is JSON, and a draft is the document itself as markdown: write the markdown into that file, with no JSON around it.`,
    )
  })

  it('exits 1 with the draft it refused, printed with its line breaks', async () => {
    const { pass } = await answerWithTheDraft(DRAFT_WITHOUT_A_SECTION)

    expect(pass.exitCode).toBe(1)
    expect(pass.lines[0]).toBe(
      `The draft the model wrote for ${STAGE_DIRECTORY} could not be read. Its reply was:\n\n${DRAFT_WITHOUT_A_SECTION}`,
    )
  })

  it('refuses a draft when the person changed the epic while the agent was writing', async () => {
    const { seeded, pass } = await draftForAnEpicThatChanged()

    expect(pass).toStrictEqual({
      lines: [
        OLDER_PROMPT_LINE,
        expect.stringContaining('The wait is now an hour.'),
        documentAnswerFileLineIn(seeded.artifactsDirectory, EPIC_SLUG),
      ],
      exitCode: 1,
    })
    expect(await producedDocumentOf(seeded)).toMatchObject({ status: 'missing' })
  })

  it('takes the draft once the agent has read the changed epic', async () => {
    const { seeded } = await draftForAnEpicThatChanged()

    await runInDirectory(seeded.artifactsDirectory)

    expect(await producedDocumentOf(seeded)).toMatchObject({ status: 'draft' })
  })

  it('keeps the answer file of a draft that it refused', async () => {
    const { answerPath } = await answerWithTheDraft(DRAFT_WITHOUT_A_SECTION)

    expect(existsSync(answerPath)).toBe(true)
  })

  it('leaves the document of the stage missing when it refused the draft', async () => {
    const { seeded } = await answerWithTheDraft(DRAFT_WITHOUT_A_SECTION)

    expect(await producedDocumentOf(seeded)).toMatchObject({ status: 'missing' })
  })
})
