import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { GitFilesystemPlanningStorageClient } from './git-filesystem-planning-storage-client'

const OLDER = '2026-11-20T10:00:00.000Z'
const NEWER = '2026-11-21T10:00:00.000Z'

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

async function writeDatedFile(path: string, markdown: string, writtenAt: string): Promise<void> {
  await writeFile(path, markdown)
  await utimes(path, new Date(writtenAt), new Date(writtenAt))
}

describe('GitFilesystemPlanningStorageClient epic dates', () => {
  it.each([
    { newest: 'PRD', prdWrittenAt: NEWER, architectureWrittenAt: OLDER },
    { newest: 'architecture', prdWrittenAt: OLDER, architectureWrittenAt: NEWER },
  ])(
    'dates an epic without a marker by its newest file, which is the $newest',
    async ({ prdWrittenAt, architectureWrittenAt }) => {
      const artifactsDirectory = await mkdtemp(join(tmpdir(), 'sf-git-prd-dates-'))
      temporaryDirectories.push(artifactsDirectory)
      const epicDirectory = join(artifactsDirectory, 'dated-epic')
      await mkdir(epicDirectory)
      await writeDatedFile(join(epicDirectory, 'PRD.md'), '# Dated epic\n', prdWrittenAt)
      await writeDatedFile(join(epicDirectory, 'ARCH.md'), '# Design\n', architectureWrittenAt)

      const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
      const record = await storage.getEpicRecord('dated-epic')

      expect(record?.documents).toHaveLength(2)
      expect(record?.epic.updatedAt).toBe(NEWER)
    },
  )
})
