import { describe, expect, it } from 'vitest'
import { GitHubCliFilesClient } from './github-cli-files-client'
import type { GitHubCommandOutput } from './github-cli-model'

interface RunCommand {
  readonly args: readonly string[]
  readonly input: string | undefined
}

function clientThatPrints(outputs: readonly Partial<GitHubCommandOutput>[]): {
  readonly client: GitHubCliFilesClient
  readonly commands: readonly RunCommand[]
} {
  const commands: RunCommand[] = []
  const client = new GitHubCliFilesClient({
    runGhCommand: (args, input) => {
      const output = outputs[commands.length]
      commands.push({ args, input })
      return Promise.resolve({ exitCode: 0, stdout: '', stderr: '', ...output })
    },
  })
  return { client, commands }
}

describe('GitHubCliFilesClient.listFileIds', () => {
  it('reads the tree of the default branch when it is given no commit', async () => {
    const { client, commands } = clientThatPrints([{ stdout: '{"tree":[]}' }])

    await client.listFileIds({ directory: 'docs/plans' })

    expect(commands[0]?.args).toStrictEqual([
      'api',
      'repos/{owner}/{repo}/git/trees/HEAD:docs%2Fplans?recursive=1',
    ])
  })

  it('returns the ids of the files without the directories', async () => {
    const tree = [
      { path: 'questions', type: 'tree', sha: 't1' },
      { path: 'questions/prd.yml', type: 'blob', sha: 'b1' },
    ]
    const { client } = clientThatPrints([{ stdout: JSON.stringify({ tree }) }])

    const ids = await client.listFileIds({ directory: 'docs/plans', commit: 'c1' })

    expect([...ids]).toStrictEqual([['questions/prd.yml', 'b1']])
  })

  it('returns no files for a directory that GitHub does not have', async () => {
    const { client } = clientThatPrints([{ exitCode: 1, stderr: 'gh: Not Found (HTTP 404)' }])

    expect((await client.listFileIds({ directory: 'docs/plans' })).size).toBe(0)
  })

  it('reports why gh failed', async () => {
    const { client } = clientThatPrints([{ exitCode: 4, stderr: 'gh auth login\n' }])

    await expect(client.listFileIds({ directory: 'docs/plans' })).rejects.toThrow(
      "'gh api repos/{owner}/{repo}/git/trees/HEAD:docs%2Fplans?recursive=1' exited with 4: gh auth login",
    )
  })

  it.each(['no json', '{"tree":"none"}'])('refuses the answer %s', async (stdout) => {
    const { client } = clientThatPrints([{ stdout }])

    await expect(client.listFileIds({ directory: 'docs/plans' })).rejects.toThrow(
      'returned a shape this app does not understand',
    )
  })
})

describe('GitHubCliFilesClient.commitFiles', () => {
  it('sends the contents of the files as base64', async () => {
    const { client, commands } = clientThatPrints([{ stdout: 'NTCoding/living-architecture\n' }])

    await client.commitFiles({
      branch: 'plan/invoice-export/1',
      expectedHead: 'c1',
      headline: 'docs: add a plan',
      written: [{ path: 'docs/prd.md', contents: new TextEncoder().encode('€ plan') }],
      removed: ['docs/old.md'],
    })

    expect(JSON.parse(String(commands[1]?.input))).toHaveProperty('variables.input', {
      branch: {
        repositoryNameWithOwner: 'NTCoding/living-architecture',
        branchName: 'plan/invoice-export/1',
      },
      expectedHeadOid: 'c1',
      message: { headline: 'docs: add a plan' },
      fileChanges: {
        additions: [{ path: 'docs/prd.md', contents: Buffer.from('€ plan').toString('base64') }],
        deletions: [{ path: 'docs/old.md' }],
      },
    })
  })
})

describe('GitHubCliFilesClient.createPullRequest', () => {
  const REQUEST = { branch: 'plan/invoice-export/1', title: 'docs: add a plan', body: 'The plan.' }

  it('returns the number and the address of the pull request', async () => {
    const url = 'https://github.com/NTCoding/living-architecture/pull/610'
    const { client } = clientThatPrints([{ stdout: `Warning: 1 change\n${url}\n` }])

    expect(await client.createPullRequest(REQUEST)).toStrictEqual({ number: 610, url })
  })

  it('refuses an answer without the address', async () => {
    const { client } = clientThatPrints([{ stdout: 'done\n' }])

    await expect(client.createPullRequest(REQUEST)).rejects.toThrow(
      "'gh pr create' did not print the URL of the pull request: done",
    )
  })
})
