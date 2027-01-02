import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { readDirectoryFiles, repositoryPathOf } from './directory-files-client'

const roots: string[] = []

function newRoot(): string {
  const root = mkdtempSync(path.join(tmpdir(), 'sf-directory-files-'))
  roots.push(root)
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

describe('readDirectoryFiles', () => {
  it('reads the files of a directory and of its subdirectories', () => {
    const root = newRoot()
    mkdirSync(path.join(root, 'questions'))
    writeFileSync(path.join(root, 'prd.md'), 'plan')
    writeFileSync(path.join(root, 'questions', 'prd.yml'), 'rounds')

    expect(readDirectoryFiles(root).map((file) => file.path)).toStrictEqual([
      'prd.md',
      'questions/prd.yml',
    ])
  })

  it('leaves hidden files out', () => {
    const root = newRoot()
    writeFileSync(path.join(root, '.agent-answer.md'), 'unfinished')

    expect(readDirectoryFiles(root)).toStrictEqual([])
  })

  it('returns no files for a directory that does not exist', () => {
    expect(readDirectoryFiles('/nowhere/plans')).toStrictEqual([])
  })
})

describe('repositoryPathOf', () => {
  it('follows a link to the directory', () => {
    const root = newRoot()
    mkdirSync(path.join(root, '.git'))
    mkdirSync(path.join(root, 'factory', 'plans'), { recursive: true })
    symlinkSync(path.join(root, 'factory', 'plans'), path.join(root, 'link'))

    expect(repositoryPathOf(path.join(root, 'link'))).toBe('factory/plans')
  })

  it('refuses a directory outside a repository', () => {
    const root = newRoot()

    expect(() => repositoryPathOf(root)).toThrow(`"${root}" is not in a git repository.`)
  })
})
