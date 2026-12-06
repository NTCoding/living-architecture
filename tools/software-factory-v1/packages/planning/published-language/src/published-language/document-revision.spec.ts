import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { DocumentRevision, InvalidPlanningIdentifierError } from '../index'

describe('DocumentRevision', () => {
  it('computes SHA-256 hashes matching Node crypto', () => {
    const samples = ['', '# Title\n\nBody with UTF-8: Rivière 🚀', 'a'.repeat(120)]
    for (const sample of samples) {
      const expected = createHash('sha256').update(sample, 'utf8').digest('hex')
      expect(DocumentRevision.fromContent(sample).toString()).toBe(expected)
    }
  })

  it('treats uppercase equivalent SHA-256 digests as equal', () => {
    const revA = DocumentRevision.fromContent('# Hello')
    const revB = DocumentRevision.parse(revA.toString().toUpperCase())
    const revC = DocumentRevision.fromContent('# World')

    expect(revA.equals(revB)).toBe(true)
    expect(revA.equals(revC)).toBe(false)
  })

  it('rejects malformed revision strings', () => {
    expect(() => DocumentRevision.parse('not-a-sha')).toThrow(InvalidPlanningIdentifierError)
    expect(() => DocumentRevision.parse('not-a-sha')).toThrow('Invalid document revision')
  })
})
