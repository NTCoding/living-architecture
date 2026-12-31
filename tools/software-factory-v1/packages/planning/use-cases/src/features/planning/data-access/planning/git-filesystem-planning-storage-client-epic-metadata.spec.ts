import type { EpicSnapshot } from '@software-factory/planning-published-language'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openGitPrdArtifacts, type GitPrdArtifacts } from './__fixtures__/git-prd-artifacts'
import { computeEpicRecordRevision, type StoredEpicRecord } from './planning-storage-client'

const TWO_EPICS_WITHOUT_A_MARKER = {
  'zulu-epic/prd.md': '# Product Requirements Document\n\nZulu body.\n',
  'alpha-epic/prd.md': '# Product Requirements Document\n\nAlpha body.\n',
} as const

const THREADS_FILE_WITHOUT_AGENT_EDITS = [
  'threads:',
  '  - id: thread-1',
  '    epicSlug: threads-only-epic',
  '    docType: prd',
  '    anchor:',
  '      quote: Scope',
  "      prefix: ''",
  "      suffix: ''",
  '      headingPath: § Scope',
  '    anchorState: attached',
  '    status: open',
  '    messages: []',
  '    createdAt: 2026-11-20T11:00:00.000Z',
  '    updatedAt: 2026-11-20T11:00:00.000Z',
  '',
].join('\n')

const MARKER_WITH_AN_UNKNOWN_DOCUMENT_TYPE = [
  'planningId: marker-doc-entry',
  'documents:',
  '  prd:',
  '    title: Product Requirements Document',
  '  meeting-notes:',
  '    file: notes.md',
  '',
].join('\n')

function must<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new RangeError(`Missing planning fixture: ${label}`)
  }
  return value
}

async function saveEpic(
  { client }: GitPrdArtifacts,
  slug: string,
  changes: Partial<EpicSnapshot> = {},
): Promise<void> {
  const stored: StoredEpicRecord = must(await client.getEpicRecord(slug), slug)
  await client.saveEpicRecord(
    { ...stored, epic: { ...stored.epic, ...changes } },
    {
      kind: 'update-existing',
      expectedEpicRevision: computeEpicRecordRevision(stored),
      expectedDocumentRevisions: new Map(),
    },
  )
}

async function openEmptyEpicFolder(): Promise<GitPrdArtifacts> {
  const artifacts = await openGitPrdArtifacts()
  await mkdir(join(artifacts.artifactsDirectory, 'bare-epic'))
  return artifacts
}

describe('GitFilesystemPlanningStorageClient epic metadata', () => {
  it('numbers epics that have no marker by their sorted slug', async () => {
    const { client } = await openGitPrdArtifacts(TWO_EPICS_WITHOUT_A_MARKER)

    const records = await client.listEpicRecords()

    expect(records.map((record) => [record.epic.slug, record.epic.code])).toStrictEqual([
      ['alpha-epic', 'EP-1'],
      ['zulu-epic', 'EP-2'],
    ])
  })

  it('gives an epic that has no marker a code that no other epic has', async () => {
    const { client } = await openGitPrdArtifacts({
      ...TWO_EPICS_WITHOUT_A_MARKER,
      'mike-epic/marker.yml': 'planningId: mike-epic\ncode: EP-1\n',
    })

    const records = await client.listEpicRecords()

    expect(records.map((record) => [record.epic.slug, record.epic.code])).toStrictEqual([
      ['alpha-epic', 'EP-2'],
      ['mike-epic', 'EP-1'],
      ['zulu-epic', 'EP-3'],
    ])
  })

  it('keeps the code of an epic that has no marker when an epic is added before it', async () => {
    const { client } = await openGitPrdArtifacts({
      ...TWO_EPICS_WITHOUT_A_MARKER,
      'aardvark-epic/marker.yml': 'planningId: aardvark-epic\ncode: EP-3\n',
    })

    expect((await client.getEpicRecord('zulu-epic'))?.epic.code).toBe('EP-2')
  })

  it('uses the heading of the document as the title of an epic that has no marker', async () => {
    const { client } = await openGitPrdArtifacts(TWO_EPICS_WITHOUT_A_MARKER)

    const record = await client.getEpicRecord('zulu-epic')

    expect(record?.epic.title).toBe('Product Requirements Document')
  })

  it('uses the first paragraph of the document as the summary of an epic that has no marker', async () => {
    const { client } = await openGitPrdArtifacts(TWO_EPICS_WITHOUT_A_MARKER)

    const record = await client.getEpicRecord('zulu-epic')

    expect(record?.epic.summary).toBe('Zulu body.')
  })

  it('reads an empty epic folder as an epic whose title is its slug', async () => {
    const { client } = await openEmptyEpicFolder()

    const record = await client.getEpicRecord('bare-epic')

    expect(record?.epic).toStrictEqual({
      slug: 'bare-epic',
      code: 'EP-1',
      title: 'bare-epic',
      summary: 'bare-epic',
      stage: 'problem-definition',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '1970-01-01T00:00:00.000Z',
    })
  })

  it('reads no documents from an empty epic folder', async () => {
    const { client } = await openEmptyEpicFolder()

    const record = await client.getEpicRecord('bare-epic')

    expect(record?.documents).toHaveLength(0)
  })

  it('uses the document type as the title of a document that has no heading', async () => {
    const { client } = await openGitPrdArtifacts({
      'headingless-epic/prd.md': 'No heading at all.\n',
    })

    const record = await client.getEpicRecord('headingless-epic')

    expect(record?.documents.at(0)?.title).toBe('prd')
  })

  it('uses the document type as the title of an epic whose document has no heading', async () => {
    const { client } = await openGitPrdArtifacts({
      'headingless-epic/prd.md': 'No heading at all.\n',
    })

    const record = await client.getEpicRecord('headingless-epic')

    expect(record?.epic.title).toBe('prd')
  })

  it('reads the comment threads of a threads file', async () => {
    const { client } = await openGitPrdArtifacts({
      'threads-only-epic/threads.yml': THREADS_FILE_WITHOUT_AGENT_EDITS,
    })

    const record = await client.getEpicRecord('threads-only-epic')

    expect(record?.threads.map((thread) => thread.id)).toStrictEqual(['thread-1'])
  })

  it('reads no agent edits from a threads file that lists none', async () => {
    const { client } = await openGitPrdArtifacts({
      'threads-only-epic/threads.yml': THREADS_FILE_WITHOUT_AGENT_EDITS,
    })

    const record = await client.getEpicRecord('threads-only-epic')

    expect(record?.agentEdits).toHaveLength(0)
  })

  it('reads no document for a marker entry whose file does not exist', async () => {
    const { client } = await openGitPrdArtifacts({
      'marker-doc-entry/marker.yml': MARKER_WITH_AN_UNKNOWN_DOCUMENT_TYPE,
    })

    const record = await client.getEpicRecord('marker-doc-entry')

    expect(record?.documents).toHaveLength(0)
  })

  it('removes a marker entry of an unknown document type when it saves the epic', async () => {
    const artifacts = await openGitPrdArtifacts({
      'marker-doc-entry/marker.yml': MARKER_WITH_AN_UNKNOWN_DOCUMENT_TYPE,
    })

    await saveEpic(artifacts, 'marker-doc-entry')

    expect(
      await readFile(join(artifacts.artifactsDirectory, 'marker-doc-entry', 'marker.yml'), 'utf8'),
    ).not.toContain('meeting-notes')
  })

  it('keeps a marker field it does not know when it saves the epic', async () => {
    const artifacts = await openGitPrdArtifacts({
      'unknown-fields/marker.yml': 'planningId: unknown-fields\ngithubIssuesCreated: true\n',
    })

    await saveEpic(artifacts, 'unknown-fields', { githubMilestone: 'm1' })

    expect(
      await readFile(join(artifacts.artifactsDirectory, 'unknown-fields', 'marker.yml'), 'utf8'),
    ).toContain('githubIssuesCreated: true')
  })

  it('writes the GitHub milestone of the epic to the marker', async () => {
    const artifacts = await openGitPrdArtifacts({
      'unknown-fields/marker.yml': 'planningId: unknown-fields\ngithubIssuesCreated: true\n',
    })

    await saveEpic(artifacts, 'unknown-fields', { githubMilestone: 'm1' })

    expect(
      await readFile(join(artifacts.artifactsDirectory, 'unknown-fields', 'marker.yml'), 'utf8'),
    ).toContain('githubMilestone: m1')
  })
})
