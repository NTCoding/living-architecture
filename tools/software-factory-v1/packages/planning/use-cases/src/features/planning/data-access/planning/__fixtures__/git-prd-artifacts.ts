import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { onTestFinished } from 'vitest'
import { GitFilesystemPlanningStorageClient } from '../git-filesystem-planning-storage-client'

export interface GitPrdArtifacts {
  readonly artifactsDirectory: string
  readonly client: GitFilesystemPlanningStorageClient
}

export async function createArtifactsDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'sf-git-prd-'))
  onTestFinished(() => rm(directory, { recursive: true, force: true }))
  return directory
}

export async function openGitPrdArtifacts(
  files: Readonly<Record<string, string>> = {},
): Promise<GitPrdArtifacts> {
  const artifactsDirectory = await createArtifactsDirectory()
  for (const [relativePath, content] of Object.entries(files)) {
    const filePath = join(artifactsDirectory, relativePath)
    await mkdir(dirname(filePath), { recursive: true })
    await writeFile(filePath, content, 'utf8')
  }
  return {
    artifactsDirectory,
    client: new GitFilesystemPlanningStorageClient({ artifactsDirectory }),
  }
}
