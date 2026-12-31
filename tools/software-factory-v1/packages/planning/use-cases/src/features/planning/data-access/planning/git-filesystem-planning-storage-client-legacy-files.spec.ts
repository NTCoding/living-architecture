import { mkdir, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openGitPrdArtifacts, type GitPrdArtifacts } from './__fixtures__/git-prd-artifacts'
import { computeEpicRecordRevision } from './planning-storage-client'

const LEGACY_FILES = {
  'archived/PRD-phase-6-eclair-migration.md':
    '# PRD: Eclair Migration\n\nMoving Eclair onto the shared schema.\n',
  'active/PRD-phase-13-extraction-workflows.md':
    '# PRD: Extraction Workflows\n\nRunning Riviere stages in order.\n',
  'notstarted/PRD-phase-14-cross-repo-linking.md':
    '# PRD: Cross Repo Linking\n\nLinking graphs across repositories.\n',
} as const

const LEGACY_FILE_BESIDE_AN_EPIC_FOLDER = {
  'active/PRD-phase-13-extraction-workflows.md':
    '# PRD: Extraction Workflows\n\nThe consolidated long form.\n',
  'phase-13-extraction-workflows/marker.yml':
    'planningId: phase-13-extraction-workflows\nstage: planning-complete\ngithubIssueNumbers:\n  - 491\n',
  'phase-13-extraction-workflows/PRD.md': '# PRD: Extraction Workflows\n\nThe short index.\n',
  'phase-13-extraction-workflows/ARCH.md':
    '# Architecture: Extraction Workflows\n\nThe stage pipeline.\n',
} as const

const EPIC_WITH_LEGACY_MARKER_VALUES = {
  'merged-stages/prd.md': '# Product Requirements Document: Merged\n\nScope.\n',
  'merged-stages/marker.yml': [
    'planningId: merged-stages',
    'code: EP-20',
    'stage: prd-approval',
    'archiveState: active',
    'documents:',
    '  prd:',
    '    status: in-review',
    '',
  ].join('\n'),
} as const

async function saveTheArchivedLegacyEpic(): Promise<GitPrdArtifacts> {
  const artifacts = await openGitPrdArtifacts({
    'archived/PRD-phase-6-eclair-migration.md':
      LEGACY_FILES['archived/PRD-phase-6-eclair-migration.md'],
  })
  const legacy = await artifacts.client.getEpicRecord('phase-6-eclair-migration')
  if (legacy === null) {
    throw new RangeError('Expected the legacy file to be read as an epic.')
  }
  await artifacts.client.saveEpicRecord(legacy, {
    kind: 'update-existing',
    expectedEpicRevision: computeEpicRecordRevision(legacy),
    expectedDocumentRevisions: new Map(),
  })
  return artifacts
}

describe('GitFilesystemPlanningStorageClient legacy files', () => {
  it('lists the files of the three legacy folders as epics sorted by slug', async () => {
    const { client } = await openGitPrdArtifacts(LEGACY_FILES)

    const records = await client.listEpicRecords()

    expect(records.map((record) => record.epic.slug)).toStrictEqual([
      'phase-13-extraction-workflows',
      'phase-14-cross-repo-linking',
      'phase-6-eclair-migration',
    ])
  })

  it.each([
    {
      folder: 'active',
      slug: 'phase-13-extraction-workflows',
      stage: 'planning-complete',
      archiveState: 'active',
    },
    {
      folder: 'notstarted',
      slug: 'phase-14-cross-repo-linking',
      stage: 'problem-definition',
      archiveState: 'active',
    },
    {
      folder: 'archived',
      slug: 'phase-6-eclair-migration',
      stage: 'planning-complete',
      archiveState: 'shipped',
    },
  ])(
    'reads a file in the $folder folder as an $archiveState epic at $stage',
    async ({ slug, stage, archiveState }) => {
      const { client } = await openGitPrdArtifacts(LEGACY_FILES)

      const record = await client.getEpicRecord(slug)

      expect(record?.epic.stage).toBe(stage)
      expect(record?.epic.archiveState).toBe(archiveState)
    },
  )

  it('uses the heading of a legacy file as the title of the epic', async () => {
    const { client } = await openGitPrdArtifacts(LEGACY_FILES)

    const record = await client.getEpicRecord('phase-6-eclair-migration')

    expect(record?.epic.title).toBe('Eclair Migration')
  })

  it('reads the text of a legacy file as the first document of the epic', async () => {
    const { client } = await openGitPrdArtifacts(LEGACY_FILES)

    const record = await client.getEpicRecord('phase-6-eclair-migration')

    expect(record?.documents.at(0)?.markdown).toContain('Moving Eclair')
  })

  it('lists no epic for a folder inside a legacy folder', async () => {
    const { artifactsDirectory, client } = await openGitPrdArtifacts()
    await mkdir(join(artifactsDirectory, 'archived', 'nested-folder'), { recursive: true })

    expect(await client.listEpicRecords()).toStrictEqual([])
  })

  it('lists no epic for a file in a legacy folder that is not markdown', async () => {
    const { client } = await openGitPrdArtifacts({ 'archived/notes.txt': 'not a prd' })

    expect(await client.listEpicRecords()).toStrictEqual([])
  })

  it('lists no epic for a hidden folder', async () => {
    const { artifactsDirectory, client } = await openGitPrdArtifacts()
    await mkdir(join(artifactsDirectory, '.hidden-epic'))

    expect(await client.listEpicRecords()).toStrictEqual([])
  })

  it('lists one epic when an epic folder has the same slug as a legacy file', async () => {
    const { client } = await openGitPrdArtifacts(LEGACY_FILE_BESIDE_AN_EPIC_FOLDER)

    expect(await client.listEpicRecords()).toHaveLength(1)
  })

  it('reads the marker of an epic folder that has the same slug as a legacy file', async () => {
    const { client } = await openGitPrdArtifacts(LEGACY_FILE_BESIDE_AN_EPIC_FOLDER)

    const record = await client.getEpicRecord('phase-13-extraction-workflows')

    expect(record?.epic.githubIssueNumbers).toStrictEqual([491])
  })

  it('reads the documents of an epic folder that has the same slug as a legacy file', async () => {
    const { client } = await openGitPrdArtifacts(LEGACY_FILE_BESIDE_AN_EPIC_FOLDER)

    const record = await client.getEpicRecord('phase-13-extraction-workflows')

    expect(record?.documents.map((document) => document.docType)).toStrictEqual([
      'prd',
      'architecture',
    ])
    expect(record?.documents.at(0)?.markdown).toContain('The short index.')
  })

  it('writes a legacy epic to a folder of its own when it saves the epic', async () => {
    const { artifactsDirectory } = await saveTheArchivedLegacyEpic()

    expect(await readdir(join(artifactsDirectory, 'phase-6-eclair-migration'))).toContain(
      'marker.yml',
    )
  })

  it('lists a legacy epic once after it saves the epic', async () => {
    const { client } = await saveTheArchivedLegacyEpic()

    expect(await client.listEpicRecords()).toHaveLength(1)
  })

  it('keeps the stage of a legacy epic when it saves the epic', async () => {
    const { client } = await saveTheArchivedLegacyEpic()

    const record = await client.getEpicRecord('phase-6-eclair-migration')

    expect(record?.epic.stage).toBe('planning-complete')
  })

  it('reads the legacy stage prd-approval as prd', async () => {
    const { client } = await openGitPrdArtifacts(EPIC_WITH_LEGACY_MARKER_VALUES)

    const record = await client.getEpicRecord('merged-stages')

    expect(record?.epic.stage).toBe('prd')
  })

  it('reads the legacy document status in-review as draft', async () => {
    const { client } = await openGitPrdArtifacts(EPIC_WITH_LEGACY_MARKER_VALUES)

    const record = await client.getEpicRecord('merged-stages')

    expect(record?.documents[0]?.status).toBe('draft')
  })
})
