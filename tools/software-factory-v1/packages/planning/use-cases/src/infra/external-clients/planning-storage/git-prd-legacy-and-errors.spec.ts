import type { PlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { GitFilesystemPlanningStorageClient } from './git-filesystem-planning-storage-client'
import { GitPrdFileContentError } from './git-prd-files'
import {
  StorageDuplicateEpicError,
  StorageRevisionConflictError,
  type StoredEpicRecord,
} from './planning-storage-client'

class MissingFixtureError extends RangeError {
  constructor(label: string) {
    super(`Missing planning fixture: ${label}`)
    this.name = 'MissingFixtureError'
  }
}

const temporaryDirectories: string[] = []

async function createArtifactsDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'sf-git-prd-legacy-'))
  temporaryDirectories.push(directory)
  return directory
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

function must<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new MissingFixtureError(label)
  }
  return value
}

function buildRecord(slug: string): StoredEpicRecord {
  const document: PlanningDocumentSnapshot = {
    epicSlug: slug,
    docType: 'prd',
    title: 'Product Requirements Document',
    markdown: `# Product Requirements Document: ${slug}\n\nScope for ${slug}.\n`,
    revision: 'a'.repeat(64),
    status: 'draft',
    updatedAt: '2026-11-20T10:00:00.000Z',
  }
  return {
    epic: {
      slug,
      code: 'EP-9',
      title: `Epic ${slug}`,
      summary: `Summary for ${slug}`,
      stage: 'prd',
      archiveState: 'active',
      githubIssueNumbers: [101],
      updatedAt: '2026-11-20T10:00:00.000Z',
    },
    documents: [document],
    threads: [],
    agentEdits: [],
    questions: [],
    agentRequests: [],
  }
}

describe('GitFilesystemPlanningStorageClient conflicts', () => {
  it('refuses to create an epic that already exists', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const record = buildRecord('duplicate-epic')
    await client.saveEpicRecord(record, { isNew: true })

    await expect(client.saveEpicRecord(record, { isNew: true })).rejects.toThrow(
      StorageDuplicateEpicError,
    )
  })

  it('refuses a write when the document on disk changed after it was read', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const record = buildRecord('conflicting-epic')
    await client.saveEpicRecord(record, { isNew: true })
    const documentPath = join(artifactsDirectory, 'conflicting-epic', 'prd.md')
    await writeFile(documentPath, '# Product Requirements Document\n\nEdited elsewhere.\n', 'utf8')

    await expect(
      client.saveEpicRecord(buildRecord('conflicting-epic'), {
        expectedDocumentRevisions: new Map([
          ['prd', must(record.documents.at(0), 'record document').revision],
        ]),
      }),
    ).rejects.toThrow(StorageRevisionConflictError)
    expect(await readFile(documentPath, 'utf8')).toContain('Edited elsewhere.')
  })

  it('accepts a write when the expected revisions match or name a document that does not exist yet', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await client.saveEpicRecord(buildRecord('matching-epic'), { isNew: true })
    const storedDocument = must(
      (await client.getEpicRecord('matching-epic'))?.documents.at(0),
      'stored document',
    )

    await client.saveEpicRecord(buildRecord('matching-epic'), {
      expectedDocumentRevisions: new Map([
        ['prd', storedDocument.revision],
        ['architecture', 'b'.repeat(64)],
      ]),
    })

    expect((await client.getEpicRecord('matching-epic'))?.documents.at(0)?.revision).toBe(
      storedDocument.revision,
    )
  })
})

describe('GitFilesystemPlanningStorageClient legacy single file PRDs', () => {
  it('reads PRDs that still live as one markdown file per folder', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'archived'), { recursive: true })
    await mkdir(join(artifactsDirectory, 'active'), { recursive: true })
    await mkdir(join(artifactsDirectory, 'notstarted'), { recursive: true })
    await writeFile(
      join(artifactsDirectory, 'archived', 'PRD-phase-6-eclair-migration.md'),
      '# PRD: Eclair Migration\n\nMoving Eclair onto the shared schema.\n',
      'utf8',
    )
    await writeFile(
      join(artifactsDirectory, 'active', 'PRD-phase-13-extraction-workflows.md'),
      '# PRD: Extraction Workflows\n\nRunning Riviere stages in order.\n',
      'utf8',
    )
    await writeFile(
      join(artifactsDirectory, 'notstarted', 'PRD-phase-14-cross-repo-linking.md'),
      '# PRD: Cross Repo Linking\n\nLinking graphs across repositories.\n',
      'utf8',
    )

    const records = await client.listEpicRecords()

    expect(
      records.map((record) => [record.epic.slug, record.epic.stage, record.epic.archiveState]),
    ).toStrictEqual([
      ['phase-13-extraction-workflows', 'planning-complete', 'active'],
      ['phase-14-cross-repo-linking', 'problem-definition', 'active'],
      ['phase-6-eclair-migration', 'planning-complete', 'shipped'],
    ])
    expect(records.at(2)?.epic.title).toBe('Eclair Migration')
    expect(records.at(2)?.documents.at(0)?.markdown).toContain('Moving Eclair')
  })

  it('skips nested folders, other file types, and hidden folders', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'archived', 'nested-folder'), { recursive: true })
    await mkdir(join(artifactsDirectory, '.hidden-epic'), { recursive: true })
    await writeFile(join(artifactsDirectory, 'archived', 'notes.txt'), 'not a prd', 'utf8')

    expect(await client.listEpicRecords()).toStrictEqual([])
  })

  it('reads the epic folder rather than the legacy file that shares its slug', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'active'), { recursive: true })
    await mkdir(join(artifactsDirectory, 'phase-13-extraction-workflows'), { recursive: true })
    await writeFile(
      join(artifactsDirectory, 'active', 'PRD-phase-13-extraction-workflows.md'),
      '# PRD: Extraction Workflows\n\nThe consolidated long form.\n',
      'utf8',
    )
    await writeFile(
      join(artifactsDirectory, 'phase-13-extraction-workflows', 'marker.yml'),
      'planningId: phase-13-extraction-workflows\nstage: planning-complete\ngithubIssueNumbers:\n  - 491\n',
      'utf8',
    )
    await writeFile(
      join(artifactsDirectory, 'phase-13-extraction-workflows', 'PRD.md'),
      '# PRD: Extraction Workflows\n\nThe short index.\n',
      'utf8',
    )
    await writeFile(
      join(artifactsDirectory, 'phase-13-extraction-workflows', 'ARCH.md'),
      '# Architecture: Extraction Workflows\n\nThe stage pipeline.\n',
      'utf8',
    )

    const records = await client.listEpicRecords()

    expect(records).toHaveLength(1)
    expect(records.at(0)?.epic.githubIssueNumbers).toStrictEqual([491])
    expect(records.at(0)?.documents.map((document) => document.docType)).toStrictEqual([
      'prd',
      'architecture',
    ])
    expect(records.at(0)?.documents.at(0)?.markdown).toContain('The short index.')
  })

  it('moves a legacy PRD into its own folder when it is saved, and then reads only the folder', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'archived'), { recursive: true })
    await writeFile(
      join(artifactsDirectory, 'archived', 'PRD-phase-6-eclair-migration.md'),
      '# PRD: Eclair Migration\n\nMoving Eclair onto the shared schema.\n',
      'utf8',
    )

    const legacyRecord = must(
      await client.getEpicRecord('phase-6-eclair-migration'),
      'legacy record',
    )
    await client.saveEpicRecord(legacyRecord)

    const records = await client.listEpicRecords()
    expect(records).toHaveLength(1)
    expect(records.at(0)?.epic.stage).toBe('planning-complete')
    expect(
      (await readdir(join(artifactsDirectory, 'phase-6-eclair-migration'))).includes('marker.yml'),
    ).toBe(true)
  })
})

describe('GitFilesystemPlanningStorageClient invalid files', () => {
  it('refuses a marker file that is not valid YAML', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'broken-marker'), { recursive: true })
    await writeFile(join(artifactsDirectory, 'broken-marker', 'marker.yml'), 'stage: [', 'utf8')

    await expect(client.getEpicRecord('broken-marker')).rejects.toThrow(GitPrdFileContentError)
  })

  it('reads an epic written while drafting and approval were two stages as one stage', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'merged-stages'), { recursive: true })
    await writeFile(
      join(artifactsDirectory, 'merged-stages', 'prd.md'),
      '# Product Requirements Document: Merged\n\nScope.\n',
      'utf8',
    )
    await writeFile(
      join(artifactsDirectory, 'merged-stages', 'marker.yml'),
      [
        'planningId: merged-stages',
        'code: EP-20',
        'stage: prd-approval',
        'archiveState: active',
        'documents:',
        '  prd:',
        '    status: in-review',
        '',
      ].join('\n'),
      'utf8',
    )

    const record = await client.getEpicRecord('merged-stages')

    expect(record?.epic.stage).toBe('prd')
    expect(record?.documents[0]?.status).toBe('draft')
  })

  it('refuses a marker file whose document status the code does not know', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'wrong-status'), { recursive: true })
    await writeFile(
      join(artifactsDirectory, 'wrong-status', 'marker.yml'),
      'planningId: wrong-status\nstage: prd\ndocuments:\n  prd:\n    status: half-baked\n',
      'utf8',
    )

    await expect(client.getEpicRecord('wrong-status')).rejects.toThrow(GitPrdFileContentError)
  })

  it('refuses a marker file that breaks the contract', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'empty-stage'), { recursive: true })
    await writeFile(
      join(artifactsDirectory, 'empty-stage', 'marker.yml'),
      'planningId: empty-stage\nstage: ""\n',
      'utf8',
    )

    await expect(client.getEpicRecord('empty-stage')).rejects.toThrow('the marker file is invalid')
  })

  it('refuses a marker file whose stage is not a planning stage', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'wrong-stage'), { recursive: true })
    await writeFile(
      join(artifactsDirectory, 'wrong-stage', 'marker.yml'),
      'planningId: wrong-stage\nstage: shipping\n',
      'utf8',
    )

    await expect(client.getEpicRecord('wrong-stage')).rejects.toThrow(GitPrdFileContentError)
  })

  it('refuses a threads file that is not valid YAML', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'broken-threads'), { recursive: true })
    await writeFile(join(artifactsDirectory, 'broken-threads', 'threads.yml'), 'threads: [', 'utf8')

    await expect(client.getEpicRecord('broken-threads')).rejects.toThrow(GitPrdFileContentError)
  })

  it('refuses a threads file whose threads field is not a list', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'bad-shape'), { recursive: true })
    await writeFile(
      join(artifactsDirectory, 'bad-shape', 'threads.yml'),
      'threads: not-a-list\n',
      'utf8',
    )

    await expect(client.getEpicRecord('bad-shape')).rejects.toThrow(GitPrdFileContentError)
  })

  it('refuses a thread entry that is missing its anchor', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'bad-thread'), { recursive: true })
    await writeFile(
      join(artifactsDirectory, 'bad-thread', 'threads.yml'),
      'threads:\n  - id: thread-1\n    epicSlug: bad-thread\n',
      'utf8',
    )

    await expect(client.getEpicRecord('bad-thread')).rejects.toThrow(GitPrdFileContentError)
  })

  it('refuses an agent edit entry that is missing its kind', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'bad-edit'), { recursive: true })
    await writeFile(
      join(artifactsDirectory, 'bad-edit', 'threads.yml'),
      'agentEdits:\n  - id: edit-1\n    epicSlug: bad-edit\n',
      'utf8',
    )

    await expect(client.getEpicRecord('bad-edit')).rejects.toThrow(GitPrdFileContentError)
  })
})
