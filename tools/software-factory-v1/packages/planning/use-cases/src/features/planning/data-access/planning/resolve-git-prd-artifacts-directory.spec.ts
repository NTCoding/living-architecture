import { describe, expect, it } from 'vitest'
import { resolveGitPrdArtifactsDirectory } from './git-filesystem-planning-storage-client'

describe('resolveGitPrdArtifactsDirectory', () => {
  it('returns the directory that FACTORY_ARTIFACTS_DIR is set to', () => {
    expect(
      resolveGitPrdArtifactsDirectory({ FACTORY_ARTIFACTS_DIR: 'custom-artifacts-directory' }),
    ).toBe('custom-artifacts-directory')
  })

  it.each([
    { state: 'not set', environment: {} },
    { state: 'blank', environment: { FACTORY_ARTIFACTS_DIR: '   ' } },
  ])(
    'returns the artifacts directory of the repository when FACTORY_ARTIFACTS_DIR is $state',
    ({ environment }) => {
      expect(resolveGitPrdArtifactsDirectory(environment)).toMatch(
        /tools\/software-factory-v1\/artifacts\/planning\/PRDs$/,
      )
    },
  )
})
