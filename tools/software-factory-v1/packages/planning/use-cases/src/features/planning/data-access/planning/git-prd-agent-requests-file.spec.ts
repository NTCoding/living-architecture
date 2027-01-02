import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { replaceFilesystemFileSet } from '../../../../infra/external-clients/node-fs/node-fs-file-set'
import {
  gitPrdAgentRequestsFileChange,
  readGitPrdAgentRequestsFile,
} from './git-prd-agent-requests-file'
import { GitPrdFileContentError } from './git-prd-file-content-error'

const temporaryDirectories: string[] = []

async function createEpicDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'sf-git-prd-agent-requests-'))
  temporaryDirectories.push(directory)
  return directory
}

async function saveAgentRequests(
  directoryPath: string,
  requests: Parameters<typeof gitPrdAgentRequestsFileChange>[0],
): Promise<void> {
  await replaceFilesystemFileSet({ directoryPath, journalPath: `${directoryPath}.undo.json` }, [
    gitPrdAgentRequestsFileChange(requests),
  ])
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('readGitPrdAgentRequestsFile', () => {
  it('returns no requests for an epic that has no agent requests file', async () => {
    const directory = await createEpicDirectory()

    expect(await readGitPrdAgentRequestsFile(directory)).toStrictEqual([])
  })

  it('returns every waiting request of the file', async () => {
    const directory = await createEpicDirectory()
    await writeFile(
      join(directory, 'agent-requests.yml'),
      'requests:\n  - job: answers-sent\n    stage: prd\n  - job: comment-raised\n    stage: prd\n',
    )

    expect(await readGitPrdAgentRequestsFile(directory)).toStrictEqual([
      { job: 'answers-sent', stage: 'prd' },
      { job: 'comment-raised', stage: 'prd' },
    ])
  })

  it('refuses an agent requests file that is not YAML', async () => {
    const directory = await createEpicDirectory()
    await writeFile(join(directory, 'agent-requests.yml'), 'requests: [')

    await expect(readGitPrdAgentRequestsFile(directory)).rejects.toBeInstanceOf(
      GitPrdFileContentError,
    )
  })

  it('refuses an agent requests file that names a job the code does not act on', async () => {
    const directory = await createEpicDirectory()
    await writeFile(
      join(directory, 'agent-requests.yml'),
      'requests:\n  - job: sing-a-song\n    stage: prd\n',
    )

    await expect(readGitPrdAgentRequestsFile(directory)).rejects.toThrow(
      'requests.0.job: Invalid option: expected one of "stage-moved"|"answers-sent"|"comment-raised"|"agent-notified"',
    )
  })

  it('reads the legacy stage architecture-approval as architecture', async () => {
    const directory = await createEpicDirectory()
    await writeFile(
      join(directory, 'agent-requests.yml'),
      'requests:\n  - job: answers-sent\n    stage: architecture-approval\n',
    )

    expect(await readGitPrdAgentRequestsFile(directory)).toStrictEqual([
      { job: 'answers-sent', stage: 'architecture' },
    ])
  })

  it('refuses an agent requests file that is not a list of requests', async () => {
    const directory = await createEpicDirectory()
    await writeFile(join(directory, 'agent-requests.yml'), 'requests: everything\n')

    await expect(readGitPrdAgentRequestsFile(directory)).rejects.toBeInstanceOf(
      GitPrdFileContentError,
    )
  })

  it('refuses an agent requests file that names a stage the code does not know', async () => {
    const directory = await createEpicDirectory()
    await writeFile(
      join(directory, 'agent-requests.yml'),
      'requests:\n  - job: answers-sent\n    stage: not-a-stage\n',
    )

    await expect(readGitPrdAgentRequestsFile(directory)).rejects.toBeInstanceOf(
      GitPrdFileContentError,
    )
  })
})

describe('gitPrdAgentRequestsFileChange', () => {
  it('writes an empty list for an epic that has no waiting request', async () => {
    const directory = await createEpicDirectory()

    await saveAgentRequests(directory, [])

    expect(await readFile(join(directory, 'agent-requests.yml'), 'utf8')).toBe('requests: []\n')
  })

  it('writes an empty list that is read back as no requests', async () => {
    const directory = await createEpicDirectory()

    await saveAgentRequests(directory, [])

    expect(await readGitPrdAgentRequestsFile(directory)).toStrictEqual([])
  })

  it('writes requests that are read back unchanged', async () => {
    const directory = await createEpicDirectory()
    const requests = [
      { job: 'answers-sent', stage: 'prd' },
      { job: 'agent-notified', stage: 'architecture' },
    ] as const
    await saveAgentRequests(directory, [])

    await saveAgentRequests(directory, requests)

    expect(await readGitPrdAgentRequestsFile(directory)).toStrictEqual(requests)
  })
})
