import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { DocumentRevision, InvalidPlanningIdentifierError } from '../index'

describe('DocumentRevision', () => {
  it('computes the same SHA-256 hash as Node crypto', () => {
    const samples = ['', '# Title\n\nBody with UTF-8: Rivière 🚀', 'a'.repeat(120)]
    for (const sample of samples) {
      const expected = createHash('sha256').update(sample, 'utf8').digest('hex')
      expect(DocumentRevision.fromContent(sample).toString()).toBe(expected)
    }
  })

  it('equals the same SHA-256 digest written in uppercase', () => {
    const revision = DocumentRevision.fromContent('# Hello')
    const uppercase = DocumentRevision.parse(revision.toString().toUpperCase())

    expect(revision.equals(uppercase)).toBe(true)
  })

  it('differs from the revision of other content', () => {
    const revision = DocumentRevision.fromContent('# Hello')

    expect(revision.equals(DocumentRevision.fromContent('# World'))).toBe(false)
  })

  it('rejects a revision that is not a SHA-256 digest', () => {
    expect(() => DocumentRevision.parse('not-a-sha')).toThrow(InvalidPlanningIdentifierError)
    expect(() => DocumentRevision.parse('not-a-sha')).toThrow('Invalid document revision')
  })
})
