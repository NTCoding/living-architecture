import type { PlanningStageQuestions } from '@software-factory/planning-published-language'
import { chmod, readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createArtifactsDirectory } from './__fixtures__/git-prd-artifacts'
import { GitFilesystemPlanningStorageClient } from './git-filesystem-planning-storage-client'
import { InMemoryPlanningStorageClient } from './in-memory-planning-storage-client'
import { computeEpicRecordRevision, type StoredEpicRecord } from './planning-storage-client'

const EPIC_SLUG = 'cross-repo-graph-linking'

const PRD_QUESTIONS: PlanningStageQuestions = {
  epicSlug: EPIC_SLUG,
  stage: 'prd',
  updatedAt: '2026-11-30T10:00:00.000Z',
  questions: [{ id: 'q-goal', round: 1, question: 'What is the goal?' }],
}

function must<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new RangeError(`Missing planning fixture: ${label}`)
  }
  return value
}

interface StoredEpicWithQuestions {
  readonly client: GitFilesystemPlanningStorageClient
  readonly epicDirectory: string
  readonly questionsDirectory: string
  readonly stored: StoredEpicRecord
}

async function storeEpicWithProblemDefinitionQuestions(
  reportQuestionsFileRemovalFailure?: (error: { readonly filePath: string }) => void,
): Promise<StoredEpicWithQuestions> {
  const artifactsDirectory = await createArtifactsDirectory()
  const client = new GitFilesystemPlanningStorageClient({
    artifactsDirectory,
    ...(reportQuestionsFileRemovalFailure === undefined
      ? {}
      : { reportQuestionsFileRemovalFailure }),
  })
  const record = must(await new InMemoryPlanningStorageClient().getEpicRecord(EPIC_SLUG), EPIC_SLUG)
  await client.saveEpicRecord(record, { kind: 'create-new' })
  return {
    client,
    epicDirectory: join(artifactsDirectory, EPIC_SLUG),
    questionsDirectory: join(artifactsDirectory, EPIC_SLUG, 'questions'),
    stored: must(await client.getEpicRecord(EPIC_SLUG), 'stored epic'),
  }
}

async function saveWithQuestions(
  { client, stored }: StoredEpicWithQuestions,
  questions: readonly PlanningStageQuestions[],
): Promise<void> {
  await client.saveEpicRecord(
    { ...stored, questions },
    {
      kind: 'update-existing',
      expectedEpicRevision: computeEpicRecordRevision(stored),
      expectedDocumentRevisions: new Map(),
    },
  )
}

async function saveWithoutQuestionsInALockedDirectory(
  epic: StoredEpicWithQuestions,
): Promise<void> {
  await chmod(epic.questionsDirectory, 0o500)
  try {
    await saveWithQuestions(epic, [])
  } finally {
    await chmod(epic.questionsDirectory, 0o700)
  }
}

describe('GitFilesystemPlanningStorageClient questions files', () => {
  it('has a questions file only for the stages that still have questions', async () => {
    const epic = await storeEpicWithProblemDefinitionQuestions()

    await saveWithQuestions(epic, [PRD_QUESTIONS])

    expect(await readdir(epic.questionsDirectory)).toStrictEqual(['prd.yml'])
  })

  it('keeps the document of a stage whose questions file it removes', async () => {
    const epic = await storeEpicWithProblemDefinitionQuestions()

    await saveWithQuestions(epic, [PRD_QUESTIONS])

    expect(await readFile(join(epic.epicDirectory, 'problem-definition.md'), 'utf8')).toContain(
      'Problem Definition',
    )
  })

  it('reports the questions file that it could not remove', async () => {
    const report = vi.fn()
    const epic = await storeEpicWithProblemDefinitionQuestions(report)

    await saveWithoutQuestionsInALockedDirectory(epic)

    expect(report).toHaveBeenCalledTimes(1)
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({
        filePath: join(epic.questionsDirectory, 'problem-definition.yml'),
      }),
    )
  })

  it('leaves the questions file that it could not remove in place', async () => {
    const epic = await storeEpicWithProblemDefinitionQuestions(vi.fn())

    await saveWithoutQuestionsInALockedDirectory(epic)

    expect(await readdir(epic.questionsDirectory)).toStrictEqual(['problem-definition.yml'])
  })

  it('writes the documents of the epic when it could not remove a questions file', async () => {
    const epic = await storeEpicWithProblemDefinitionQuestions(vi.fn())

    await saveWithoutQuestionsInALockedDirectory(epic)

    expect(await readFile(join(epic.epicDirectory, 'problem-definition.md'), 'utf8')).toContain(
      'Problem Definition',
    )
  })

  it('prints the questions file that it could not remove when it is given no reporter', async () => {
    const epic = await storeEpicWithProblemDefinitionQuestions()
    const print = vi.spyOn(console, 'error').mockReturnValue(undefined)

    await saveWithoutQuestionsInALockedDirectory(epic)

    expect(print.mock.calls).toStrictEqual([
      [expect.stringContaining(join(epic.questionsDirectory, 'problem-definition.yml'))],
    ])
    print.mockRestore()
  })
})
