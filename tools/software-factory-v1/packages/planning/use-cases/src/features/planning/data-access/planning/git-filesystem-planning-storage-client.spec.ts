import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSnapshot,
  PlanningDocumentSnapshot,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { cp, chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createCanonicalPlanningFixtures } from './canonical-planning-fixtures'
import { GitFilesystemPlanningStorageClient } from './git-filesystem-planning-storage-client'
import {
  computeEpicRecordRevision,
  type SaveEpicRecordMode,
  type StoredEpicRecord,
} from './planning-storage-client'

function updateExistingMode(record: StoredEpicRecord): SaveEpicRecordMode {
  return {
    kind: 'update-existing',
    expectedEpicRevision: computeEpicRecordRevision(record),
    expectedDocumentRevisions: new Map(),
  }
}

class MissingFixtureError extends RangeError {
  constructor(label: string) {
    super(`Missing planning fixture: ${label}`)
    this.name = 'MissingFixtureError'
  }
}

const REAL_PRD_DIRECTORY = resolve(
  process.cwd(),
  '../../../../../docs/project/PRD/riviere-extraction-workflows-v1',
)

const temporaryDirectories: string[] = []

async function createArtifactsDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'sf-git-prd-'))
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

function buildFixtureRecord(slug: string): StoredEpicRecord {
  const seed = createCanonicalPlanningFixtures()
  return {
    epic: must(
      seed.epics.find((epic) => epic.slug === slug),
      slug,
    ),
    documents: seed.documents.filter((document) => document.epicSlug === slug),
    threads: seed.threads.filter((thread) => thread.epicSlug === slug),
    agentEdits: seed.agentEdits.filter((notice) => notice.epicSlug === slug),
    questions: seed.questions.filter((questions) => questions.epicSlug === slug),
    agentRequests: seed.agentRequests[slug] ?? [],
  }
}

function buildQuestions(slug: string): readonly PlanningStageQuestions[] {
  return [
    {
      epicSlug: slug,
      stage: 'prd',
      updatedAt: '2026-11-20T10:00:00.000Z',
      questions: [
        { id: 'q-who', round: 1, question: 'Who has the problem?', answer: 'Maintainers.' },
        { id: 'q-why', round: 1, question: 'Why does it matter?' },
      ],
    },
  ]
}

function buildRecord(input: { readonly slug: string }): StoredEpicRecord {
  const epic: EpicSnapshot = {
    slug: input.slug,
    code: 'EP-9',
    title: `Epic ${input.slug}`,
    summary: `Summary for ${input.slug}`,
    stage: 'prd',
    archiveState: 'active',
    githubIssueNumbers: [101],
    updatedAt: '2026-11-20T10:00:00.000Z',
  }
  const document: PlanningDocumentSnapshot = {
    epicSlug: input.slug,
    docType: 'prd',
    title: 'Product Requirements Document',
    markdown: `# Product Requirements Document: ${input.slug}\n\nScope for ${input.slug}.\n`,
    revision: 'a'.repeat(64),
    status: 'draft',
    updatedAt: '2026-11-20T10:00:00.000Z',
  }
  const thread: CommentThreadSnapshot = {
    id: `thread-${input.slug}`,
    epicSlug: input.slug,
    docType: 'prd',
    anchor: { quote: 'Scope', prefix: '', suffix: '', headingPath: '§ Scope' },
    anchorState: 'attached',
    status: 'open',
    messages: [
      {
        id: 'message-1',
        author: 'human',
        body: 'Please expand this.',
        createdAt: '2026-11-20T11:00:00.000Z',
      },
    ],
    createdAt: '2026-11-20T11:00:00.000Z',
    updatedAt: '2026-11-20T11:00:00.000Z',
  }
  const agentEdit: AgentEditNoticeSnapshot = {
    id: `edit-${input.slug}`,
    epicSlug: input.slug,
    docType: 'prd',
    kind: 'applied',
    summary: 'Expanded the scope section.',
    createdAt: '2026-11-20T12:00:00.000Z',
    acknowledged: false,
  }
  return {
    epic,
    documents: [document],
    threads: [thread],
    agentEdits: [agentEdit],
    questions: buildQuestions(input.slug),
    agentRequests: [{ job: 'answers-sent', stage: 'prd' }],
  }
}

describe('GitFilesystemPlanningStorageClient', () => {
  it('persists documents, threads, agent requests, marker intact across round trips', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const record = buildFixtureRecord('riviere-extraction-workflows-v1')

    await client.saveEpicRecord(record, { kind: 'create-new' })

    const writtenFileNames = await readdir(join(artifactsDirectory, record.epic.slug))
    expect(writtenFileNames).toHaveLength(9)
    expect(await client.listEpicRecords()).toStrictEqual([record])
    expect(await client.getEpicRecord(record.epic.slug)).toStrictEqual(record)
    expect(await client.getEpicRecord('absent-epic')).toBeNull()
  })

  it('preserves all repository PRD documents unchanged on round-trip write', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const epicSlug = 'riviere-extraction-workflows-v1'
    await cp(REAL_PRD_DIRECTORY, join(artifactsDirectory, epicSlug), { recursive: true })

    const originalRecord = must(await client.getEpicRecord(epicSlug), 'real prd record')
    await client.saveEpicRecord(originalRecord, updateExistingMode(originalRecord))
    const rewritten = must(await client.getEpicRecord(epicSlug), 'rewritten real prd record')

    expect(originalRecord.documents).toHaveLength(6)
    expect(rewritten.documents).toStrictEqual(originalRecord.documents)
    expect(rewritten.epic).toStrictEqual(originalRecord.epic)
    expect(await readFile(join(artifactsDirectory, epicSlug, 'PRD.md'), 'utf8')).toBe(
      must(
        originalRecord.documents.find((document) => document.docType === 'prd'),
        'prd document',
      ).markdown,
    )
  })

  it('keeps the uppercase legacy file names instead of adding a second copy', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const epicDirectory = join(artifactsDirectory, 'legacy-case')
    await mkdir(epicDirectory, { recursive: true })
    await writeFile(join(epicDirectory, 'PRD.md'), '# PRD: Legacy Case\n\nBody.\n', 'utf8')
    await writeFile(join(epicDirectory, 'ARCH.md'), '# ARCH: Legacy Case\n\nBody.\n', 'utf8')

    const record = must(await client.getEpicRecord('legacy-case'), 'legacy case record')
    await client.saveEpicRecord(record, updateExistingMode(record))

    const markdownFileNames = (await readdir(epicDirectory))
      .filter((fileName) => fileName.endsWith('.md'))
      .toSorted((first, second) => first.localeCompare(second))
    expect(markdownFileNames).toStrictEqual(['ARCH.md', 'PRD.md'])
  })

  it('retires questions for written-artefact stages while preserving remaining stage files', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const record = buildFixtureRecord('cross-repo-graph-linking')
    await client.saveEpicRecord(record, { kind: 'create-new' })
    const saved = must(await client.getEpicRecord(record.epic.slug), 'saved record')
    const questionsDirectory = join(artifactsDirectory, record.epic.slug, 'questions')

    await client.saveEpicRecord(
      {
        ...saved,
        questions: [
          {
            epicSlug: saved.epic.slug,
            stage: 'prd',
            updatedAt: '2026-11-30T10:00:00.000Z',
            questions: [{ id: 'q-goal', round: 1, question: 'What is the goal?' }],
          },
        ],
      },
      updateExistingMode(saved),
    )

    expect(await readdir(questionsDirectory)).toStrictEqual(['prd.yml'])
    expect(
      await readFile(join(artifactsDirectory, record.epic.slug, 'problem-definition.md'), 'utf8'),
    ).toContain('Problem Definition')
  })

  it('persists document write invoking configured failure callback when stale question file removal fails', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const reportedFailures: string[] = []
    const client = new GitFilesystemPlanningStorageClient({
      artifactsDirectory,
      reportQuestionsFileRemovalFailure: (error) => {
        reportedFailures.push(error.filePath)
      },
    })
    const record = buildFixtureRecord('cross-repo-graph-linking')
    await client.saveEpicRecord(record, { kind: 'create-new' })
    const saved = must(await client.getEpicRecord(record.epic.slug), 'saved record')
    const questionsDirectory = join(artifactsDirectory, record.epic.slug, 'questions')
    await chmod(questionsDirectory, 0o500)

    try {
      await client.saveEpicRecord({ ...saved, questions: [] }, updateExistingMode(saved))
    } finally {
      await chmod(questionsDirectory, 0o700)
    }

    expect(reportedFailures).toStrictEqual([join(questionsDirectory, 'problem-definition.yml')])
    expect(await readdir(questionsDirectory)).toStrictEqual(['problem-definition.yml'])
    expect(
      await readFile(join(artifactsDirectory, record.epic.slug, 'problem-definition.md'), 'utf8'),
    ).toContain('Problem Definition')
  })

  it('reports a questions file it could not remove on stderr when no reporter is given', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const record = buildFixtureRecord('cross-repo-graph-linking')
    await client.saveEpicRecord(record, { kind: 'create-new' })
    const saved = must(await client.getEpicRecord(record.epic.slug), 'saved record')
    const questionsDirectory = join(artifactsDirectory, record.epic.slug, 'questions')
    await chmod(questionsDirectory, 0o500)
    const stderrFailure = vi.spyOn(console, 'error')

    try {
      await client.saveEpicRecord({ ...saved, questions: [] }, updateExistingMode(saved))
    } finally {
      await chmod(questionsDirectory, 0o700)
    }

    expect(stderrFailure.mock.calls).toStrictEqual([
      [expect.stringContaining(join(questionsDirectory, 'problem-definition.yml'))],
    ])
    stderrFailure.mockRestore()
  })
})

describe('GitFilesystemPlanningStorageClient epic metadata', () => {
  it('numbers epics that have no marker by their sorted slug', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'zulu-epic'), { recursive: true })
    await mkdir(join(artifactsDirectory, 'alpha-epic'), { recursive: true })
    await writeFile(
      join(artifactsDirectory, 'zulu-epic', 'prd.md'),
      '# Product Requirements Document\n\nZulu body.\n',
      'utf8',
    )
    await writeFile(
      join(artifactsDirectory, 'alpha-epic', 'prd.md'),
      '# Product Requirements Document\n\nAlpha body.\n',
      'utf8',
    )

    const records = await client.listEpicRecords()

    expect(records.map((record) => [record.epic.slug, record.epic.code])).toStrictEqual([
      ['alpha-epic', 'EP-1'],
      ['zulu-epic', 'EP-2'],
    ])
    expect(records.at(1)?.epic.title).toBe('Product Requirements Document')
    expect(records.at(1)?.epic.summary).toBe('Zulu body.')
  })

  it('falls back to the directory slug when an epic folder lacks marker or documents', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await mkdir(join(artifactsDirectory, 'bare-epic'), { recursive: true })

    const record = must(await client.getEpicRecord('bare-epic'), 'bare epic')

    expect(record.epic).toStrictEqual({
      slug: 'bare-epic',
      code: 'EP-1',
      title: 'bare-epic',
      summary: 'bare-epic',
      stage: 'problem-definition',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '1970-01-01T00:00:00.000Z',
    })
    expect(record.documents).toHaveLength(0)
  })

  it('names a document after its type when it has neither a marker entry nor a heading', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const epicDirectory = join(artifactsDirectory, 'headingless-epic')
    await mkdir(epicDirectory, { recursive: true })
    await writeFile(join(epicDirectory, 'prd.md'), 'No heading at all.\n', 'utf8')

    const record = must(await client.getEpicRecord('headingless-epic'), 'headingless epic')

    expect(record.documents.at(0)?.title).toBe('prd')
    expect(record.epic.title).toBe('prd')
  })

  it('parses a threads sidecar containing threads with zero agent edits', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const epicDirectory = join(artifactsDirectory, 'threads-only-epic')
    await mkdir(epicDirectory, { recursive: true })
    await writeFile(
      join(epicDirectory, 'threads.yml'),
      [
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
      ].join('\n'),
      'utf8',
    )

    const record = must(await client.getEpicRecord('threads-only-epic'), 'threads only epic')

    expect(record.threads).toHaveLength(1)
    expect(record.agentEdits).toHaveLength(0)
  })

  it('defaults marker filenames while omitting unknown document types on save', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const epicDirectory = join(artifactsDirectory, 'marker-doc-entry')
    await mkdir(epicDirectory, { recursive: true })
    await writeFile(
      join(epicDirectory, 'marker.yml'),
      [
        'planningId: marker-doc-entry',
        'documents:',
        '  prd:',
        '    title: Product Requirements Document',
        '  meeting-notes:',
        '    file: notes.md',
        '',
      ].join('\n'),
      'utf8',
    )

    const record = must(await client.getEpicRecord('marker-doc-entry'), 'marker doc entry')
    await client.saveEpicRecord(record, updateExistingMode(record))

    const markerMarkdown = await readFile(join(epicDirectory, 'marker.yml'), 'utf8')
    expect(record.documents).toHaveLength(0)
    expect(markerMarkdown).not.toContain('meeting-notes')
  })

  it('keeps marker fields that the adapter does not own', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const epicDirectory = join(artifactsDirectory, 'unknown-fields')
    await mkdir(epicDirectory, { recursive: true })
    await writeFile(
      join(epicDirectory, 'marker.yml'),
      'planningId: unknown-fields\ngithubIssuesCreated: true\n',
      'utf8',
    )
    const record = buildRecord({ slug: 'unknown-fields' })
    const existing = must(await client.getEpicRecord('unknown-fields'), 'unknown fields existing')

    await client.saveEpicRecord(
      {
        ...record,
        epic: { ...record.epic, githubMilestone: 'm1' },
      },
      updateExistingMode(existing),
    )

    const markerMarkdown = await readFile(join(epicDirectory, 'marker.yml'), 'utf8')
    expect(markerMarkdown).toContain('githubIssuesCreated: true')
    expect(markerMarkdown).toContain('githubMilestone: m1')
  })

  it('returns no records when the artifacts directory does not exist', async () => {
    const artifactsDirectory = join(await createArtifactsDirectory(), 'missing')
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })

    expect(await client.listEpicRecords()).toStrictEqual([])
  })
})
