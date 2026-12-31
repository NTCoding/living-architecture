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

async function createNotesFile(): Promise<string> {
  const filePath = join(await createTemporaryDirectory(), 'notes.md')
  await writeFile(filePath, '# Notes\n', 'utf8')
  return filePath
}

describe('readFilesystemTextFile', () => {
  it('returns the text of a file', async () => {
    expect(await readFilesystemTextFile(await createNotesFile())).toBe('# Notes\n')
  })

  it('returns null for a file that does not exist', async () => {
    const directory = await createTemporaryDirectory()

    expect(await readFilesystemTextFile(join(directory, 'absent.md'))).toBeNull()
  })
})

describe('requireFilesystemTextFileWithTimestamp', () => {
  it('returns the text of a file', async () => {
    const file = await requireFilesystemTextFileWithTimestamp(await createNotesFile())

    expect(file.content).toBe('# Notes\n')
  })

  it('returns the UTC time the file was last changed', async () => {
    const file = await requireFilesystemTextFileWithTimestamp(await createNotesFile())

    expect(file.updatedAt.endsWith('Z')).toBe(true)
  })

  it('throws FilesystemReadError for a file that does not exist', async () => {
    const directory = await createTemporaryDirectory()

    await expect(
      requireFilesystemTextFileWithTimestamp(join(directory, 'absent.md')),
    ).rejects.toThrow(FilesystemReadError)
  })
})

describe('writeFilesystemTextFileAtomically', () => {
  it('creates the parent directories the file needs', async () => {
    const directory = await createTemporaryDirectory()
    const filePath = join(directory, 'epic', 'nested', 'prd.md')

    await writeFilesystemTextFileAtomically(filePath, '# PRD\n')

    expect(await readFile(filePath, 'utf8')).toBe('# PRD\n')
  })

  it('leaves no temporary file beside the file it wrote', async () => {
    const directory = await createTemporaryDirectory()

    await writeFilesystemTextFileAtomically(join(directory, 'prd.md'), '# PRD\n')

    expect(await listFilesystemDirectory(directory)).toStrictEqual([
      { name: 'prd.md', isDirectory: false },
    ])
  })
})

describe('listFilesystemDirectory', () => {
  it('returns the entries of a directory', async () => {
    const directory = await createTemporaryDirectory()
    await writeFile(join(directory, 'prd.md'), '# PRD\n', 'utf8')

    expect(await listFilesystemDirectory(directory)).toStrictEqual([
      { name: 'prd.md', isDirectory: false },
    ])
  })

  it('returns no entries for a directory that does not exist', async () => {
    const directory = await createTemporaryDirectory()

    expect(await listFilesystemDirectory(join(directory, 'absent'))).toStrictEqual([])
  })
})

describe('attemptFilesystemTextFileRemoval', () => {
  it('removes the file', async () => {
    const directory = await createTemporaryDirectory()
    const filePath = join(directory, 'notes.md')
    await writeFile(filePath, '# Notes\n', 'utf8')

    expect(await attemptFilesystemTextFileRemoval(filePath)).toBeNull()

    expect(await listFilesystemDirectory(directory)).toStrictEqual([])
  })

  it('returns no failure for a file that does not exist', async () => {
    const directory = await createTemporaryDirectory()

    expect(await attemptFilesystemTextFileRemoval(join(directory, 'absent.md'))).toBeNull()
  })

  it('returns FilesystemRemovalError for a file that the filesystem refused to remove', async () => {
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
})

describe('withFilesystemDirectoryLock', () => {
  it('runs the work once another holder releases the lock', async () => {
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

  it('rejects with EEXIST when the lock is still taken after the last retry', async () => {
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
