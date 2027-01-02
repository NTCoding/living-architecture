import { describe, expect, it } from 'vitest'
import {
  isGitPrdLegacyDirectoryName,
  isGitPrdMarkdownFileName,
  listGitPrdLegacyDirectoryNames,
  resolveGitPrdCanonicalMarkdownFileName,
  resolveGitPrdMarkdownFileName,
  slugifyGitPrdFileName,
} from './git-prd-layout'

describe('resolveGitPrdCanonicalMarkdownFileName', () => {
  it('returns architecture.md for the architecture document', () => {
    expect(resolveGitPrdCanonicalMarkdownFileName('architecture')).toBe('architecture.md')
  })
})

describe('resolveGitPrdMarkdownFileName', () => {
  it.each([
    { found: 'PRD.md', available: ['PRD.md'] },
    { found: 'prd.md', available: ['prd.md', 'PRD.md'] },
    { found: null, available: ['other.md'] },
  ])('returns $found for the prd of a folder with the files $available', ({ found, available }) => {
    expect(resolveGitPrdMarkdownFileName('prd', available)).toBe(found)
  })
})

describe('listGitPrdLegacyDirectoryNames', () => {
  it('lists the 2 directories that held epics before every epic had its own', () => {
    expect(listGitPrdLegacyDirectoryNames()).toStrictEqual(['active', 'archived'])
  })
})

describe('isGitPrdLegacyDirectoryName', () => {
  it.each([
    { directoryName: 'archived', isLegacy: true },
    { directoryName: 'software-factory-ux', isLegacy: false },
  ])('returns $isLegacy for the directory $directoryName', ({ directoryName, isLegacy }) => {
    expect(isGitPrdLegacyDirectoryName(directoryName)).toBe(isLegacy)
  })
})

describe('isGitPrdMarkdownFileName', () => {
  it.each([
    { fileName: 'delivery.md', isMarkdown: true },
    { fileName: 'marker.yml', isMarkdown: false },
    { fileName: 'threads.yml', isMarkdown: false },
  ])('returns $isMarkdown for the file $fileName', ({ fileName, isMarkdown }) => {
    expect(isGitPrdMarkdownFileName(fileName)).toBe(isMarkdown)
  })
})

describe('slugifyGitPrdFileName', () => {
  it.each([
    { fileName: 'PRD-phase-6-eclair_migration.md', slug: 'phase-6-eclair-migration' },
    { fileName: 'prd.md', slug: 'prd' },
    { fileName: 'notes.txt', slug: 'notes-txt' },
    { fileName: '-PRD-.md', slug: 'prd' },
  ])('turns $fileName into the slug $slug', ({ fileName, slug }) => {
    expect(slugifyGitPrdFileName(fileName)).toBe(slug)
  })
})
