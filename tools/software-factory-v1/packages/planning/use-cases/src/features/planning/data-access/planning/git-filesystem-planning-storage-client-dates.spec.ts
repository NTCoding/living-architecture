import { mkdir, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openGitPrdArtifacts } from './__fixtures__/git-prd-artifacts'

const OLDER = '2026-11-20T10:00:00.000Z'
const NEWER = '2026-11-21T10:00:00.000Z'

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
      const { artifactsDirectory, client } = await openGitPrdArtifacts()
      const epicDirectory = join(artifactsDirectory, 'dated-epic')
      await mkdir(epicDirectory)
      await writeDatedFile(join(epicDirectory, 'PRD.md'), '# Dated epic\n', prdWrittenAt)
      await writeDatedFile(join(epicDirectory, 'ARCH.md'), '# Design\n', architectureWrittenAt)

      const record = await client.getEpicRecord('dated-epic')

      expect(record?.documents).toHaveLength(2)
      expect(record?.epic.updatedAt).toBe(NEWER)
    },
  )
})
