import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  readGitPrdAgentRequestsFile,
  writeGitPrdAgentRequestsFile,
} from './git-prd-agent-requests-file'
import { GitPrdFileContentError } from './git-prd-files'

const temporaryDirectories: string[] = []

async function createEpicDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'sf-git-prd-agent-requests-'))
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

describe('agent requests file', () => {
  it('returns no requests when the epic holds no agent requests file', async () => {
    const directory = await createEpicDirectory()

    expect(await readGitPrdAgentRequestsFile(directory)).toStrictEqual([])
  })

  it('reads the job and the stage of every waiting request', async () => {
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

  it('writes an epic with no waiting request as an empty list', async () => {
    const directory = await createEpicDirectory()

    await writeGitPrdAgentRequestsFile(directory, [])

    expect(await readFile(join(directory, 'agent-requests.yml'), 'utf8')).toBe('requests: []\n')
  })

  it('writes the requests and reads them back unchanged', async () => {
    const directory = await createEpicDirectory()
    const requests = [
      { job: 'answers-sent', stage: 'prd' },
      { job: 'agent-notified', stage: 'architecture' },
    ] as const

    await writeGitPrdAgentRequestsFile(directory, [])

    expect(await readGitPrdAgentRequestsFile(directory)).toStrictEqual([])
    await writeGitPrdAgentRequestsFile(directory, requests)
    expect(await readGitPrdAgentRequestsFile(directory)).toStrictEqual(requests)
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

  it('reads a request written while drafting and approval were two stages as one stage', async () => {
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
