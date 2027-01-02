import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  FilesystemReadError,
  listFilesystemDirectory,
  readFilesystemTextFile,
  requireFilesystemTextFileWithTimestamp,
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

  it('throws the filesystem error for a path that cannot be read as a file', async () => {
    const directory = await createTemporaryDirectory()

    await expect(readFilesystemTextFile(directory)).rejects.toThrow(/EISDIR/u)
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
