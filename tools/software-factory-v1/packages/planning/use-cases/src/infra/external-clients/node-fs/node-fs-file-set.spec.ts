import { chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readFilesystemTextFile } from './node-fs-client'
import {
  FilesystemFileSetBusyError,
  readFilesystemFileSet,
  replaceFilesystemFileSet,
  restoreInterruptedFilesystemFileSet,
  type FilesystemFileSet,
} from './node-fs-file-set'

const workspace = { root: '' }

function fileSet(): FilesystemFileSet {
  return {
    directoryPath: join(workspace.root, 'set'),
    journalPath: join(workspace.root, '.set.undo.json'),
  }
}

async function contentsOfSet(): Promise<readonly (string | null)[]> {
  return Promise.all(
    ['a.md', 'b.md', join('nested', 'c.md')].map((path) =>
      readFilesystemTextFile(join(fileSet().directoryPath, path)),
    ),
  )
}

async function interruptAfterChanging(contents: Readonly<Record<string, string>>): Promise<void> {
  const previousContents = await Promise.all(
    Object.keys(contents).map(async (relativePath) => ({
      relativePath,
      content: await readFilesystemTextFile(join(fileSet().directoryPath, relativePath)),
    })),
  )
  await writeFile(fileSet().journalPath, JSON.stringify(previousContents))
  await mkdir(join(fileSet().directoryPath, 'nested'), { recursive: true })
  for (const [relativePath, content] of Object.entries(contents)) {
    await writeFile(join(fileSet().directoryPath, relativePath), content)
  }
}

beforeEach(async () => {
  workspace.root = await mkdtemp(join(tmpdir(), 'sf-node-fs-set-'))
})

afterEach(async () => {
  await rm(workspace.root, { recursive: true, force: true })
})

describe('replaceFilesystemFileSet', () => {
  it('writes every file that has contents in the change', async () => {
    await replaceFilesystemFileSet(fileSet(), [{ relativePath: 'a.md', content: 'a1' }])

    await replaceFilesystemFileSet(fileSet(), [
      { relativePath: 'a.md', content: 'a2' },
      { relativePath: 'b.md', content: 'b2' },
    ])

    expect(await contentsOfSet()).toStrictEqual(['a2', 'b2', null])
  })

  it('removes a file whose contents are null in the change', async () => {
    await replaceFilesystemFileSet(fileSet(), [
      { relativePath: 'a.md', content: 'a1' },
      { relativePath: join('nested', 'c.md'), content: 'c1' },
    ])

    await replaceFilesystemFileSet(fileSet(), [
      { relativePath: join('nested', 'c.md'), content: null },
    ])

    expect(await contentsOfSet()).toStrictEqual(['a1', null, null])
  })

  it('leaves no journal behind after a change', async () => {
    await replaceFilesystemFileSet(fileSet(), [{ relativePath: 'a.md', content: 'a1' }])

    expect(await readdir(workspace.root)).toStrictEqual(['set'])
  })

  it('puts every file back when one of them cannot be changed', async () => {
    await replaceFilesystemFileSet(fileSet(), [
      { relativePath: 'a.md', content: 'a1' },
      { relativePath: join('nested', 'c.md'), content: 'c1' },
    ])
    const nestedDirectory = join(fileSet().directoryPath, 'nested')
    await chmod(nestedDirectory, 0o500)

    try {
      await expect(
        replaceFilesystemFileSet(fileSet(), [
          { relativePath: 'a.md', content: 'a2' },
          { relativePath: 'b.md', content: 'b2' },
          { relativePath: join('nested', 'd.md'), content: 'd2' },
        ]),
      ).rejects.toThrow(/EACCES/u)
    } finally {
      await chmod(nestedDirectory, 0o700)
    }

    expect(await contentsOfSet()).toStrictEqual(['a1', null, 'c1'])
    expect(await readdir(workspace.root)).toStrictEqual(['set'])
  })
})

describe('restoreInterruptedFilesystemFileSet', () => {
  it('puts back the contents from before the interrupted change', async () => {
    await replaceFilesystemFileSet(fileSet(), [{ relativePath: 'a.md', content: 'a1' }])
    await interruptAfterChanging({ 'a.md': 'a2', 'b.md': 'b2' })

    await restoreInterruptedFilesystemFileSet(fileSet())

    expect(await contentsOfSet()).toStrictEqual(['a1', null, null])
    expect(await readdir(workspace.root)).toStrictEqual(['set'])
  })

  it('removes the directory an interrupted first change created', async () => {
    await interruptAfterChanging({ 'a.md': 'a1', [join('nested', 'c.md')]: 'c1' })

    await restoreInterruptedFilesystemFileSet(fileSet())

    expect(await readdir(workspace.root)).toStrictEqual([])
  })

  it('changes nothing when no change was interrupted', async () => {
    await replaceFilesystemFileSet(fileSet(), [{ relativePath: 'a.md', content: 'a1' }])

    await restoreInterruptedFilesystemFileSet(fileSet())

    expect(await contentsOfSet()).toStrictEqual(['a1', null, null])
  })

  it('keeps the previous contents when they cannot be put back', async () => {
    await replaceFilesystemFileSet(fileSet(), [{ relativePath: 'a.md', content: 'a1' }])
    await interruptAfterChanging({ [join('nested', 'c.md')]: 'c2' })
    await chmod(fileSet().directoryPath, 0o500)

    try {
      await expect(restoreInterruptedFilesystemFileSet(fileSet())).rejects.toThrow(/EACCES/u)
    } finally {
      await chmod(fileSet().directoryPath, 0o700)
    }

    expect(await readFile(fileSet().journalPath, 'utf8')).toContain('c.md')
  })
})

describe('readFilesystemFileSet', () => {
  it('reads again when a whole change landed during the read', async () => {
    await replaceFilesystemFileSet(fileSet(), [
      { relativePath: 'a.md', content: 'a1' },
      { relativePath: 'b.md', content: 'b1' },
    ])
    const changesToLand = [
      () =>
        replaceFilesystemFileSet(fileSet(), [
          { relativePath: 'a.md', content: 'a2' },
          { relativePath: 'b.md', content: 'b2' },
        ]),
    ]

    const contents = await readFilesystemFileSet({
      fileSet: fileSet(),
      read: async () => {
        const first = await readFilesystemTextFile(join(fileSet().directoryPath, 'a.md'))
        await changesToLand.pop()?.()
        return [first, await readFilesystemTextFile(join(fileSet().directoryPath, 'b.md'))]
      },
      waitForChangeInProgress: () => Promise.resolve(),
    })

    expect(contents).toStrictEqual(['a2', 'b2'])
  })

  it('waits for a change in progress before it reads', async () => {
    await replaceFilesystemFileSet(fileSet(), [{ relativePath: 'a.md', content: 'a1' }])
    await interruptAfterChanging({ 'a.md': 'a2' })

    const contents = await readFilesystemFileSet({
      fileSet: fileSet(),
      read: contentsOfSet,
      waitForChangeInProgress: () => restoreInterruptedFilesystemFileSet(fileSet()),
    })

    expect(contents).toStrictEqual(['a1', null, null])
  })

  it('throws the error of a read that no change overlapped', async () => {
    await expect(
      readFilesystemFileSet({
        fileSet: fileSet(),
        read: () => Promise.reject(new RangeError('unreadable')),
        waitForChangeInProgress: () => Promise.resolve(),
      }),
    ).rejects.toThrow('unreadable')
  })

  it('throws the filesystem error when the directory cannot be examined', async () => {
    await writeFile(join(workspace.root, 'file.md'), '')

    await expect(
      readFilesystemFileSet({
        fileSet: { ...fileSet(), directoryPath: join(workspace.root, 'file.md', 'set') },
        read: () => Promise.resolve('unreachable'),
        waitForChangeInProgress: () => Promise.resolve(),
      }),
    ).rejects.toThrow(/ENOTDIR/u)
  })

  it('gives up when the files never stop changing', async () => {
    await writeFile(fileSet().journalPath, '[]')

    await expect(
      readFilesystemFileSet(
        {
          fileSet: fileSet(),
          read: contentsOfSet,
          waitForChangeInProgress: () => Promise.resolve(),
        },
        2,
      ),
    ).rejects.toThrow(FilesystemFileSetBusyError)
  })
})
