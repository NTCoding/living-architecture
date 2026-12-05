import { describe, expect, it } from 'vitest'
import {
  isGitPrdLegacyDirectoryName,
  isGitPrdMarkdownFileName,
  listGitPrdLegacyDirectoryNames,
  resolveGitPrdCanonicalMarkdownFileName,
  resolveGitPrdMarkdownFileName,
  slugifyGitPrdFileName,
} from './git-prd-layout'

describe('git-prd-layout', () => {
  it('resolves the markdown file name for a document type', () => {
    expect(resolveGitPrdCanonicalMarkdownFileName('architecture')).toBe('architecture.md')
    expect(resolveGitPrdMarkdownFileName('prd', ['PRD.md'])).toBe('PRD.md')
    expect(resolveGitPrdMarkdownFileName('prd', ['prd.md', 'PRD.md'])).toBe('prd.md')
    expect(resolveGitPrdMarkdownFileName('prd', ['other.md'])).toBeNull()
  })

  it('recognises legacy directory names', () => {
    expect(listGitPrdLegacyDirectoryNames()).toStrictEqual(['active', 'archived', 'notstarted'])
    expect(isGitPrdLegacyDirectoryName('archived')).toBe(true)
    expect(isGitPrdLegacyDirectoryName('software-factory-ux')).toBe(false)
  })

  it('recognises markdown document file names', () => {
    expect(isGitPrdMarkdownFileName('delivery.md')).toBe(true)
  })

  it('excludes marker alongside threads sidecar YAML files from markdown detection', () => {
    expect(isGitPrdMarkdownFileName('marker.yml')).toBe(false)
    expect(isGitPrdMarkdownFileName('threads.yml')).toBe(false)
  })

  it('derives an epic slug from a legacy filename', () => {
    expect(slugifyGitPrdFileName('PRD-phase-6-eclair_migration.md')).toBe(
      'phase-6-eclair-migration',
    )
    expect(slugifyGitPrdFileName('prd.md')).toBe('prd')
    expect(slugifyGitPrdFileName('notes.txt')).toBe('notes-txt')
    expect(slugifyGitPrdFileName('-PRD-.md')).toBe('prd')
  })
})
