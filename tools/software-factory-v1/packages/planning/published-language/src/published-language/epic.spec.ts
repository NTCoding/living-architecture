import { describe, expect, it } from 'vitest'
import {
  ARCHIVE_STATES,
  EpicCode,
  EpicSlug,
  InvalidPlanningIdentifierError,
  parseEpicSnapshot,
  parseEpicSummary,
} from '../index'

describe('EpicSlug', () => {
  it('removes the spaces around a valid slug', () => {
    expect(EpicSlug.parse('  software-factory-ux  ').toString()).toBe('software-factory-ux')
  })

  it('derives a lowercase kebab-case slug from an epic title', () => {
    expect(EpicSlug.fromTitle('Software Factory UX (v1)!').toString()).toBe(
      'software-factory-ux-v1',
    )
  })

  it('rejects a non-kebab-case slug with InvalidPlanningIdentifierError', () => {
    expect(() => EpicSlug.parse('Not Valid')).toThrow(InvalidPlanningIdentifierError)
    expect(() => EpicSlug.parse('Not Valid')).toThrow('Invalid epic slug')
  })

  it('rejects a title containing no alphanumeric characters', () => {
    expect(() => EpicSlug.fromTitle('   ---   ')).toThrow(InvalidPlanningIdentifierError)
    expect(() => EpicSlug.fromTitle('   ---   ')).toThrow('Cannot derive an epic slug')
  })
})

describe('EpicCode', () => {
  it('reads “ ep-15 ” as EP-15', () => {
    expect(EpicCode.parse(' ep-15 ').toString()).toBe('EP-15')
  })

  it('formats a positive integer sequence number as EP-<number>', () => {
    expect(EpicCode.fromNumber(15).toString()).toBe('EP-15')
  })

  it('rejects a malformed epic code prefix', () => {
    expect(() => EpicCode.parse('EPIC-15')).toThrow('Invalid epic code')
  })

  it('rejects zero or non-integer epic sequence numbers', () => {
    expect(() => EpicCode.fromNumber(0)).toThrow('positive integer')
    expect(() => EpicCode.fromNumber(1.5)).toThrow('positive integer')
  })

  it('starts at EP-1 when no code is taken', () => {
    expect(EpicCode.fromFirstFreeAfter([]).toString()).toBe('EP-1')
  })

  it('takes the number after the highest code, whatever their order', () => {
    const taken = [EpicCode.parse('EP-9'), EpicCode.parse('EP-12'), EpicCode.parse('EP-3')]

    expect(EpicCode.fromFirstFreeAfter(taken).toString()).toBe('EP-13')
  })
})

describe('EpicSnapshot', () => {
  it('has the archive states active, shipped', () => {
    expect(ARCHIVE_STATES).toStrictEqual(['active', 'shipped'])
  })

  it('parses a valid EpicSnapshot payload', () => {
    const epic = parseEpicSnapshot({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Living CAD workspace.',
      stage: 'prd',
      archiveState: 'active',
      githubMilestone: 'software-factory-ux',
      githubIssueNumbers: [501, 502],
      updatedAt: '2026-11-28T10:06:00.000Z',
    })

    expect(epic.success).toBe(true)
  })

  it('parses a valid EpicSummary payload', () => {
    const summary = parseEpicSummary({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Living CAD workspace.',
      stage: 'prd',
      archiveState: 'active',
      openThreadCount: 2,
      unreadAgentEditCount: 1,
      activeDocType: 'prd',
      githubIssueNumbers: [],
      updatedAt: '2026-11-28T10:06:00.000Z',
    })

    expect(summary.success).toBe(true)
  })

  it('rejects an EpicSummary whose slug is not kebab-case', () => {
    const badSummary = parseEpicSummary({ slug: 'BAD SLUG' })

    expect(badSummary.success).toBe(false)
  })
})
