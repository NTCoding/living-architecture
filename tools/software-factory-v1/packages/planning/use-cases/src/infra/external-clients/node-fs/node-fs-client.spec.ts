import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  FilesystemReadError,
  FilesystemRemovalError,
  attemptFilesystemTextFileRemoval,
  listFilesystemDirectory,
  readFilesystemTextFile,
  requireFilesystemTextFileWithTimestamp,
  withFilesystemDirectoryLock,
  writeFilesystemTextFileAtomically,
} from './node-fs-client'

const temporaryDirectories: string[] = []

async function createTemporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'sf-node-fs-'))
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

describe('node-fs-client', () => {
  it('reads existing file contents returning null when absent', async () => {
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
    ).rejects.toThrow(FilesystemReadError)
  })

  it('returns text content alongside UTC ISO timestamp for an existing file', async () => {
    const directory = await createTemporaryDirectory()
    const filePath = join(directory, 'notes.md')
    await writeFile(filePath, '# Notes\n', 'utf8')

    const file = await requireFilesystemTextFileWithTimestamp(filePath)

    expect(file.content).toBe('# Notes\n')
    expect(file.updatedAt.endsWith('Z')).toBe(true)
  })

  it('creates missing parent directories during atomic write leaving zero temp files', async () => {
    const directory = await createTemporaryDirectory()
    const filePath = join(directory, 'epic', 'nested', 'prd.md')

    await writeFilesystemTextFileAtomically(filePath, '# PRD\n')

    expect(await readFile(filePath, 'utf8')).toBe('# PRD\n')
    expect(await listFilesystemDirectory(join(directory, 'epic', 'nested'))).toHaveLength(1)
  })

  it('lists directory entries treating absent directories as empty', async () => {
    const directory = await createTemporaryDirectory()
    await writeFile(join(directory, 'prd.md'), '# PRD\n', 'utf8')

    const entries = await listFilesystemDirectory(directory)

    expect(entries).toStrictEqual([{ name: 'prd.md', isDirectory: false }])
    expect(await listFilesystemDirectory(join(directory, 'absent'))).toStrictEqual([])
  })

  it('deletes existing files while treating missing files as already gone', async () => {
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
        FilesystemRemovalError,
      )
    } finally {
      await chmod(directory, 0o700)
    }
  })

  it('retries directory lock acquisition until an existing lock clears', async () => {
    const directory = await createTemporaryDirectory()
    const lockPath = join(directory, '.sample.epic.lock')
    await writeFile(lockPath, '', 'utf8')
    setTimeout(() => {
      void rm(lockPath, { force: true })
    }, 20)

    const result = await withFilesystemDirectoryLock(directory, '.sample.epic.lock', () =>
      Promise.resolve('acquired'),
    )

    expect(result).toBe('acquired')
  })

  it('rejects directory lock acquisition when lock contention persists past retry limit', async () => {
    const directory = await createTemporaryDirectory()
    await writeFile(join(directory, '.sample.epic.lock'), '', 'utf8')

    await expect(
      withFilesystemDirectoryLock(
        directory,
        '.sample.epic.lock',
        () => Promise.resolve('unreachable'),
        1,
      ),
    ).rejects.toThrow(/EEXIST/)
  })
})
