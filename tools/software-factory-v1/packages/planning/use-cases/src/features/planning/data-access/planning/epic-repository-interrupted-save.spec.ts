import { Epic } from '@software-factory/planning-domain-model'
import type { PlanningDocumentType } from '@software-factory/planning-published-language'
import { spawnSync } from 'node:child_process'
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { EpicRepository } from './epic-repository'
import { GitFilesystemPlanningStorageClient } from './git-filesystem-planning-storage-client'

const SLUG = 'interrupted-epic'
const workspace = { directory: '' }

function epics(): EpicRepository {
  return new EpicRepository(
    new GitFilesystemPlanningStorageClient({ artifactsDirectory: workspace.directory }),
  )
}

async function createEpicAtFirstStage(): Promise<void> {
  await epics().saveNew(
    Epic.createNew({
      slug: SLUG,
      code: 'EP-1',
      title: 'Interrupted epic',
      summary: 'An epic whose save stops halfway.',
      nowIso: '2026-12-31T10:00:00.000Z',
    }),
  )
}

async function moveToSecondStage(): Promise<void> {
  const epic = await epics().loadBySlug(SLUG)
  approveProblemDefinition(epic)
  epic.requestStageWork()
  await epics().save(epic)
}

function requireRevision(epic: Epic, docType: PlanningDocumentType): string {
  const document = epic.toDocumentSnapshots().find((candidate) => candidate.docType === docType)
  if (document === undefined) {
    throw new RangeError(`Missing document ${docType}`)
  }
  return document.revision
}

function approveProblemDefinition(epic: Epic): void {
  const { document } = epic.writeDocument({
    docType: 'problem-definition',
    markdown: '# Problem definition',
    expectedRevision: requireRevision(epic, 'problem-definition'),
    status: 'draft',
    nowIso: '2026-12-31T11:00:00.000Z',
  })
  epic.approveDraft({ readRevision: document.revision, nowIso: '2026-12-31T11:00:00.000Z' })
}

/**
 * The state a process leaves when it stops between two files of a save: the contents from before
 * the save in the undo file, one file already changed, and a lock whose owner is gone.
 */
async function leaveSaveHalfDone(): Promise<void> {
  const requestsFile = join(workspace.directory, SLUG, 'agent-requests.yml')
  const previousContent = await readFile(requestsFile, 'utf8')
  await writeFile(
    join(workspace.directory, `.${SLUG}.epic.undo.json`),
    JSON.stringify([{ relativePath: 'agent-requests.yml', content: previousContent }]),
  )
  await writeFile(
    requestsFile,
    'requests:\n  - job: stage-moved\n    stage: solution-exploration\n',
  )
  await writeFile(
    join(workspace.directory, `.${SLUG}.epic.lock`),
    JSON.stringify({ processId: spawnSync(process.execPath, ['--version']).pid }),
  )
}

beforeEach(async () => {
  workspace.directory = await mkdtemp(join(tmpdir(), 'sf-interrupted-save-'))
  await createEpicAtFirstStage()
})

afterEach(async () => {
  await rm(workspace.directory, { recursive: true, force: true })
})

describe('EpicRepository when a save stops halfway', () => {
  it('loads the epic as it was before the save', async () => {
    await leaveSaveHalfDone()

    const epic = await epics().loadBySlug(SLUG)

    expect(epic.toSnapshot().stage).toBe('problem-definition')
    expect(epic.toAgentRequestSnapshots()).toStrictEqual([])
  })

  it('has no epic when the save that would have created it stopped halfway', async () => {
    await mkdir(join(workspace.directory, 'never-created'))
    await writeFile(join(workspace.directory, 'never-created', 'prd.md'), '# PRD\n')
    await writeFile(
      join(workspace.directory, '.never-created.epic.undo.json'),
      JSON.stringify([{ relativePath: 'prd.md', content: null }]),
    )

    const slugs = (await epics().load()).map((epic) => epic.toSnapshot().slug)

    expect(slugs).toStrictEqual([SLUG])
  })

  it('saves the epic again afterwards', async () => {
    await leaveSaveHalfDone()

    await moveToSecondStage()

    const epic = await epics().loadBySlug(SLUG)
    expect(epic.toSnapshot().stage).toBe('solution-exploration')
    expect(epic.toAgentRequestSnapshots()).toStrictEqual([
      { job: 'stage-moved', stage: 'solution-exploration' },
    ])
    expect(await readdir(workspace.directory)).toStrictEqual([SLUG])
  })

  it('leaves the epic unchanged when the save is refused by the filesystem', async () => {
    const epic = await epics().loadBySlug(SLUG)
    epic.publishStageQuestions({
      stage: 'problem-definition',
      questions: [1, 2, 3, 4].map((ordinal) => ({
        id: `q-${String(ordinal)}`,
        round: 1,
        question: `Question ${String(ordinal)}?`,
      })),
      nowIso: '2026-12-31T10:30:00.000Z',
    })
    await epics().save(epic)
    const answered = await epics().loadBySlug(SLUG)
    answered.retireQuestionsForDocument('problem-definition')
    approveProblemDefinition(answered)
    const questionsDirectory = join(workspace.directory, SLUG, 'questions')
    await chmod(questionsDirectory, 0o500)

    try {
      await expect(epics().save(answered)).rejects.toThrow(/EACCES/u)
    } finally {
      await chmod(questionsDirectory, 0o700)
    }

    const reloaded = await epics().loadBySlug(SLUG)
    expect(reloaded.toSnapshot().stage).toBe('problem-definition')
    expect(reloaded.toQuestionSnapshots()).toHaveLength(1)
  })
})
