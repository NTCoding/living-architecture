import type { PlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  GitFilesystemPlanningStorageClient,
  resolveGitPrdArtifactsDirectory,
} from './git-filesystem-planning-storage-client'
import { GitPrdFileContentError } from './git-prd-file-content-error'
import {
  computeEpicRecordRevision,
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
  const directory = await mkdtemp(join(tmpdir(), 'sf-git-prd-errors-'))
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

describe('resolveGitPrdArtifactsDirectory', () => {
  it('uses FACTORY_ARTIFACTS_DIR when configured', () => {
    expect(
      resolveGitPrdArtifactsDirectory({ FACTORY_ARTIFACTS_DIR: 'custom-artifacts-directory' }),
    ).toBe('custom-artifacts-directory')
  })

  it('defaults to the repository artifacts directory when unset or blank', () => {
    expect(resolveGitPrdArtifactsDirectory({})).toMatch(
      /tools\/software-factory-v1\/artifacts\/planning\/PRDs$/,
    )
    expect(resolveGitPrdArtifactsDirectory({ FACTORY_ARTIFACTS_DIR: '   ' })).toMatch(
      /tools\/software-factory-v1\/artifacts\/planning\/PRDs$/,
    )
  })
})

describe('GitFilesystemPlanningStorageClient', () => {
  it('throws StorageDuplicateEpicError when creating an already stored epic', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const record = buildRecord('duplicate-epic')
    await client.saveEpicRecord(record, { kind: 'create-new' })

    await expect(client.saveEpicRecord(record, { kind: 'create-new' })).rejects.toThrow(
      StorageDuplicateEpicError,
    )
  })

  it('throws StorageRevisionConflictError when expected document revisions are stale', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const record = buildRecord('conflicting-epic')
    await client.saveEpicRecord(record, { kind: 'create-new' })
    const documentPath = join(artifactsDirectory, 'conflicting-epic', 'prd.md')
    await writeFile(documentPath, '# Product Requirements Document\n\nEdited elsewhere.\n', 'utf8')

    await expect(
      client.saveEpicRecord(buildRecord('conflicting-epic'), {
        kind: 'update-existing',
        expectedEpicRevision: computeEpicRecordRevision(record),
        expectedDocumentRevisions: new Map([
          ['prd', must(record.documents.at(0), 'record document').revision],
        ]),
      }),
    ).rejects.toThrow(StorageRevisionConflictError)
    const diskRecord = must(await client.getEpicRecord('conflicting-epic'), 'updated disk epic')
    await expect(
      client.saveEpicRecord(diskRecord, {
        kind: 'update-existing',
        expectedEpicRevision: computeEpicRecordRevision(diskRecord),
        expectedDocumentRevisions: new Map([
          ['prd', must(record.documents.at(0), 'record document').revision],
        ]),
      }),
    ).rejects.toThrow(StorageRevisionConflictError)
    expect(await readFile(documentPath, 'utf8')).toContain('Edited elsewhere.')
  })

  it('accepts updates whose expected revisions match or name an uncreated document', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await client.saveEpicRecord(buildRecord('matching-epic'), { kind: 'create-new' })
    const stored = must(await client.getEpicRecord('matching-epic'), 'stored epic record')
    const storedDocument = must(stored.documents.at(0), 'stored document')

    await client.saveEpicRecord(buildRecord('matching-epic'), {
      kind: 'update-existing',
      expectedEpicRevision: computeEpicRecordRevision(stored),
      expectedDocumentRevisions: new Map([
        ['prd', storedDocument.revision],
        ['architecture', 'b'.repeat(64)],
      ]),
    })

    expect((await client.getEpicRecord('matching-epic'))?.documents.at(0)?.revision).toBe(
      storedDocument.revision,
    )
  })

  it('reads single-file legacy PRDs from active, archived, notstarted folders', async () => {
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

  it('ignores nested folders, non-markdown files, hidden folders when listing', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'archived', 'nested-folder'), { recursive: true })
    await mkdir(join(artifactsDirectory, '.hidden-epic'), { recursive: true })
    await writeFile(join(artifactsDirectory, 'archived', 'notes.txt'), 'not a prd', 'utf8')

    expect(await client.listEpicRecords()).toStrictEqual([])
  })

  it('prefers an epic folder over a legacy single-file PRD with the same slug', async () => {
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

  it('promotes a legacy PRD into its own epic directory upon saving', async () => {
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
    await client.saveEpicRecord(legacyRecord, {
      kind: 'update-existing',
      expectedEpicRevision: computeEpicRecordRevision(legacyRecord),
      expectedDocumentRevisions: new Map(),
    })

    const records = await client.listEpicRecords()
    expect(records).toHaveLength(1)
    expect(records.at(0)?.epic.stage).toBe('planning-complete')
    expect(
      (await readdir(join(artifactsDirectory, 'phase-6-eclair-migration'))).includes('marker.yml'),
    ).toBe(true)
  })

  it('throws GitPrdFileContentError when marker YAML fails to parse', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'broken-marker'), { recursive: true })
    await writeFile(join(artifactsDirectory, 'broken-marker', 'marker.yml'), 'stage: [', 'utf8')

    await expect(client.getEpicRecord('broken-marker')).rejects.toThrow(GitPrdFileContentError)
  })

  it('normalizes legacy approval-split stage with in-review document status on load', async () => {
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

  it('throws GitPrdFileContentError when marker contains an unknown document status', async () => {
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

  it('throws GitPrdFileContentError when marker has an empty stage field', async () => {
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

  it('throws GitPrdFileContentError when marker names an unknown planning stage', async () => {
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

  it('throws GitPrdFileContentError when threads YAML fails to parse', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'broken-threads'), { recursive: true })
    await writeFile(join(artifactsDirectory, 'broken-threads', 'threads.yml'), 'threads: [', 'utf8')

    await expect(client.getEpicRecord('broken-threads')).rejects.toThrow(GitPrdFileContentError)
  })

  it('throws GitPrdFileContentError when threads field is not an array', async () => {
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

  it('throws GitPrdFileContentError when a thread entry omits its anchor', async () => {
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

  it('throws GitPrdFileContentError when an agent edit entry omits its kind', async () => {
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
