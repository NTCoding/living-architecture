import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { makeTempDir } from './__fixtures__/task-creation-epic'
import { planningPathsOf } from './planning-paths'

function repositoryWith(files: readonly string[]): string {
  const repositoryRoot = makeTempDir('sf-planning-paths-')
  for (const file of files) {
    const filePath = path.join(repositoryRoot, file)
    mkdirSync(path.dirname(filePath), { recursive: true })
    writeFileSync(filePath, '')
  }
  return repositoryRoot
}

function pathsIn(repositoryRoot: string) {
  return planningPathsOf({
    artifactsDirectory: path.join(repositoryRoot, 'PRDs'),
    epicSlug: 'role-cache',
    repositoryRoot,
  })
}

describe('planningPathsOf', () => {
  it('returns the path of a document that is written', () => {
    expect(pathsIn(repositoryWith(['PRDs/role-cache/architecture.md']))).toStrictEqual([
      { name: 'architecturePath', path: 'PRDs/role-cache/architecture.md' },
    ])
  })

  it('returns the project memory that the repository has', () => {
    expect(pathsIn(repositoryWith(['project-memory/priorities.md']))).toStrictEqual([
      { name: 'projectMemoryPrioritiesPath', path: 'project-memory/priorities.md' },
    ])
  })

  it('returns nothing for a repository without planning documents or project memory', () => {
    expect(pathsIn(repositoryWith([]))).toStrictEqual([])
  })
})
