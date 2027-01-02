import { describe, expect, it } from 'vitest'
import { openGitPrdArtifacts } from './__fixtures__/git-prd-artifacts'
import { GitPrdFileContentError } from './git-prd-file-content-error'

describe('GitFilesystemPlanningStorageClient invalid files', () => {
  it.each([
    {
      problem: 'a marker that is not YAML',
      fileName: 'marker.yml',
      content: 'stage: [',
    },
    {
      problem: 'a marker with an unknown document status',
      fileName: 'marker.yml',
      content: 'planningId: broken-epic\nstage: prd\ndocuments:\n  prd:\n    status: half-baked\n',
    },
    {
      problem: 'a marker with an unknown planning stage',
      fileName: 'marker.yml',
      content: 'planningId: broken-epic\nstage: shipping\n',
    },
    {
      problem: 'a marker with an empty stage',
      fileName: 'marker.yml',
      content: 'planningId: broken-epic\nstage: ""\n',
    },
    {
      problem: 'a threads file that is not YAML',
      fileName: 'threads.yml',
      content: 'threads: [',
    },
    {
      problem: 'a threads file whose threads are not a list',
      fileName: 'threads.yml',
      content: 'threads: not-a-list\n',
    },
    {
      problem: 'a comment thread without an anchor',
      fileName: 'threads.yml',
      content: 'threads:\n  - id: thread-1\n    epicSlug: broken-epic\n',
    },
    {
      problem: 'an agent edit without a kind',
      fileName: 'threads.yml',
      content: 'agentEdits:\n  - id: edit-1\n    epicSlug: broken-epic\n',
    },
  ])('throws GitPrdFileContentError for $problem', async ({ fileName, content }) => {
    const { client } = await openGitPrdArtifacts({ [`broken-epic/${fileName}`]: content })

    await expect(client.getEpicRecord('broken-epic')).rejects.toThrow(GitPrdFileContentError)
  })

  it('says that the marker file is invalid when its stage is empty', async () => {
    const { client } = await openGitPrdArtifacts({
      'broken-epic/marker.yml': 'planningId: broken-epic\nstage: ""\n',
    })

    await expect(client.getEpicRecord('broken-epic')).rejects.toThrow('the marker file is invalid')
  })
})
