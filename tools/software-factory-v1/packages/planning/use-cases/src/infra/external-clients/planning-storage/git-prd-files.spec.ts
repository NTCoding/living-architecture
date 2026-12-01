import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { resolveGitPrdArtifactsDirectory } from './git-filesystem-planning-storage-client'
import {
  GitPrdFileContentError,
  GitPrdFileRemovalError,
  attemptFilesystemTextFileRemoval,
  listFilesystemDirectory,
  readFilesystemTextFile,
  requireFilesystemTextFileWithTimestamp,
  writeFilesystemTextFileAtomically,
} from './git-prd-files'
import {
  buildGitPrdLegacyRecord,
  readGitPrdMarkdownHeading,
  readGitPrdMarkdownSummary,
} from './git-prd-legacy-record'
import {
  isGitPrdLegacyDirectoryName,
  isGitPrdMarkdownFileName,
  listGitPrdLegacyDirectoryNames,
  resolveGitPrdCanonicalMarkdownFileName,
  resolveGitPrdMarkdownFileName,
  slugifyGitPrdFileName,
} from './git-prd-layout'

const temporaryDirectories: string[] = []

async function createTemporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'sf-git-prd-files-'))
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

describe('git prd filesystem helpers', () => {
  it('reads a file and reports a missing file as absent', async () => {
    const directory = await createTemporaryDirectory()
    const filePath = join(directory, 'notes.md')
    await writeFile(filePath, '# Notes\n', 'utf8')

    expect(await readFilesystemTextFile(filePath)).toBe('# Notes\n')
    expect(await readFilesystemTextFile(join(directory, 'absent.md'))).toBeNull()
  })

  it('refuses a file that disappeared before its content could be read', async () => {
    const directory = await createTemporaryDirectory()

    await expect(
      requireFilesystemTextFileWithTimestamp(join(directory, 'absent.md')),
    ).rejects.toThrow(GitPrdFileContentError)
  })

  it('reads the content and the timestamp of a file that exists', async () => {
    const directory = await createTemporaryDirectory()
    const filePath = join(directory, 'notes.md')
    await writeFile(filePath, '# Notes\n', 'utf8')

    const file = await requireFilesystemTextFileWithTimestamp(filePath)

    expect(file.content).toBe('# Notes\n')
    expect(file.updatedAt.endsWith('Z')).toBe(true)
  })

  it('writes through a missing parent directory and leaves no temporary file behind', async () => {
    const directory = await createTemporaryDirectory()
    const filePath = join(directory, 'epic', 'nested', 'prd.md')

    await writeFilesystemTextFileAtomically(filePath, '# PRD\n')

    expect(await readFile(filePath, 'utf8')).toBe('# PRD\n')
    expect(await listFilesystemDirectory(join(directory, 'epic', 'nested'))).toHaveLength(1)
  })

  it('lists a directory and treats a missing directory as empty', async () => {
    const directory = await createTemporaryDirectory()
    await writeFile(join(directory, 'prd.md'), '# PRD\n', 'utf8')

    const entries = await listFilesystemDirectory(directory)

    expect(entries).toStrictEqual([{ name: 'prd.md', isDirectory: false }])
    expect(await listFilesystemDirectory(join(directory, 'absent'))).toStrictEqual([])
  })

  it('removes a file that is there and treats a file that is not there as already gone', async () => {
    const directory = await createTemporaryDirectory()
    const filePath = join(directory, 'notes.md')
    await writeFile(filePath, '# Notes\n', 'utf8')

    expect(await attemptFilesystemTextFileRemoval(filePath)).toBeNull()
    expect(await attemptFilesystemTextFileRemoval(join(directory, 'absent.md'))).toBeNull()
    expect(await listFilesystemDirectory(directory)).toStrictEqual([])
  })

  it('answers with the failure of a removal the filesystem refused', async () => {
    const directory = await createTemporaryDirectory()
    await writeFile(join(directory, 'notes.md'), '# Notes\n', 'utf8')
    await chmod(directory, 0o500)

    try {
      expect(await attemptFilesystemTextFileRemoval(join(directory, 'notes.md'))).toBeInstanceOf(
        GitPrdFileRemovalError,
      )
    } finally {
      await chmod(directory, 0o700)
    }
  })
})

describe('git prd layout', () => {
  it('resolves the markdown file name for a document type', () => {
    expect(resolveGitPrdCanonicalMarkdownFileName('architecture')).toBe('architecture.md')
    expect(resolveGitPrdMarkdownFileName('prd', ['PRD.md'])).toBe('PRD.md')
    expect(resolveGitPrdMarkdownFileName('prd', ['prd.md', 'PRD.md'])).toBe('prd.md')
    expect(resolveGitPrdMarkdownFileName('prd', ['other.md'])).toBeNull()
  })

  it('recognises legacy directories and markdown files', () => {
    expect(listGitPrdLegacyDirectoryNames()).toStrictEqual(['active', 'archived', 'notstarted'])
    expect(isGitPrdLegacyDirectoryName('archived')).toBe(true)
    expect(isGitPrdLegacyDirectoryName('software-factory-ux')).toBe(false)
    expect(isGitPrdMarkdownFileName('delivery.md')).toBe(true)
  })

  it('does not treat the marker or the threads sidecar as a markdown document', () => {
    expect(isGitPrdMarkdownFileName('marker.yml')).toBe(false)
    expect(isGitPrdMarkdownFileName('threads.yml')).toBe(false)
  })

  it('turns a legacy file name into an epic slug', () => {
    expect(slugifyGitPrdFileName('PRD-phase-6-eclair_migration.md')).toBe(
      'phase-6-eclair-migration',
    )
    expect(slugifyGitPrdFileName('prd.md')).toBe('prd')
    expect(slugifyGitPrdFileName('notes.txt')).toBe('notes-txt')
    expect(slugifyGitPrdFileName('-PRD-.md')).toBe('prd')
  })
})

describe('git prd legacy record', () => {
  it('reads the heading of a document', () => {
    expect(readGitPrdMarkdownHeading('# PRD: Eclair Migration\n\nBody')).toBe(
      'PRD: Eclair Migration',
    )
    expect(readGitPrdMarkdownHeading('No heading here')).toBeNull()
    expect(readGitPrdMarkdownHeading('# \n\nBody')).toBeNull()
  })

  it('reads the first paragraph that is not a heading, a label or a rule', () => {
    expect(readGitPrdMarkdownSummary('# Heading\n\n**Status:** Approved\n\nBody text.\n')).toBe(
      'Body text.',
    )
    expect(readGitPrdMarkdownSummary('# Heading\n\n---\n\n**Status:** Approved\n')).toBe('')
  })

  it('builds an archived record with the heading as the title and the first paragraph as the summary', () => {
    const record = buildGitPrdLegacyRecord({
      slug: 'phase-6-eclair-migration',
      code: 'EP-1',
      directoryName: 'archived',
      markdown: '# PRD: Eclair Migration\n\nMoving Eclair onto the shared schema.\n',
      updatedAt: '2026-11-01T09:00:00.000Z',
    })

    expect(record.epic).toStrictEqual({
      slug: 'phase-6-eclair-migration',
      code: 'EP-1',
      title: 'Eclair Migration',
      summary: 'Moving Eclair onto the shared schema.',
      stage: 'planning-complete',
      archiveState: 'shipped',
      githubIssueNumbers: [],
      updatedAt: '2026-11-01T09:00:00.000Z',
    })
    expect(record.documents).toHaveLength(1)
    expect(record.threads).toHaveLength(0)
    expect(record.agentEdits).toHaveLength(0)
  })

  it('turns the legacy file into one approved requirements document', () => {
    const record = buildGitPrdLegacyRecord({
      slug: 'phase-6-eclair-migration',
      code: 'EP-1',
      directoryName: 'archived',
      markdown: '# PRD: Eclair Migration\n\nMoving Eclair.\n',
      updatedAt: '2026-11-01T09:00:00.000Z',
    })

    expect(record.documents.at(0)?.docType).toBe('prd')
    expect(record.documents.at(0)?.status).toBe('approved')
    expect(record.documents.at(0)?.markdown).toContain('Moving Eclair.')
  })

  it('keeps the slug as the title when the heading carries no words of its own', () => {
    const record = buildGitPrdLegacyRecord({
      slug: 'phase-15-blank-heading',
      code: 'EP-3',
      directoryName: 'active',
      markdown: '# PRD:\n\nSome body.\n',
      updatedAt: '2026-11-03T09:00:00.000Z',
    })

    expect(record.epic.title).toBe('phase-15-blank-heading')
  })

  it('keeps the slug as the title when the file has no heading, and treats notstarted as an early stage', () => {
    const record = buildGitPrdLegacyRecord({
      slug: 'phase-14-cross-repo-linking',
      code: 'EP-2',
      directoryName: 'notstarted',
      markdown: 'Just a note, no heading.\n',
      updatedAt: '2026-11-02T09:00:00.000Z',
    })

    expect(record.epic.title).toBe('phase-14-cross-repo-linking')
    expect(record.epic.stage).toBe('problem-definition')
    expect(record.epic.archiveState).toBe('active')
  })
})

describe('git prd artifacts directory', () => {
  it('uses the configured directory when it is set', () => {
    expect(
      resolveGitPrdArtifactsDirectory({ FACTORY_ARTIFACTS_DIR: 'custom-artifacts-directory' }),
    ).toBe('custom-artifacts-directory')
  })

  it('falls back to the repository directory when nothing is configured', () => {
    expect(resolveGitPrdArtifactsDirectory({})).toMatch(
      /tools\/software-factory-v1\/artifacts\/planning\/PRDs$/,
    )
    expect(resolveGitPrdArtifactsDirectory({ FACTORY_ARTIFACTS_DIR: '   ' })).toMatch(
      /tools\/software-factory-v1\/artifacts\/planning\/PRDs$/,
    )
  })
})
