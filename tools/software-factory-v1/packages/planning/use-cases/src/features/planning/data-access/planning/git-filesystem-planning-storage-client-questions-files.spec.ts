import type { PlanningStageQuestions } from '@software-factory/planning-published-language'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openGitPrdArtifacts } from './__fixtures__/git-prd-artifacts'
import type { GitFilesystemPlanningStorageClient } from './git-filesystem-planning-storage-client'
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

async function storeEpicWithProblemDefinitionQuestions(): Promise<StoredEpicWithQuestions> {
  const { artifactsDirectory, client } = await openGitPrdArtifacts()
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
})
