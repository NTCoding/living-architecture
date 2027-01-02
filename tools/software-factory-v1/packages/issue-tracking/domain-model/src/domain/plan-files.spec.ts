import { describe, expect, it } from 'vitest'
import { PlanFiles } from '../index'

function planFiles(ids: Readonly<Record<string, string>>): PlanFiles {
  return PlanFiles.fromIds(new Map(Object.entries(ids)))
}

describe('PlanFiles.hasDocuments', () => {
  it('is true for a plan with a Markdown document', () => {
    expect(planFiles({ 'prd.md': 'a1' }).hasDocuments()).toBe(true)
  })

  it('is false for a plan that only has the marker of the epic', () => {
    expect(planFiles({ 'marker.yml': 'a1' }).hasDocuments()).toBe(false)
  })
})

describe('PlanFiles.hasSameDocumentsAs', () => {
  it.each([
    { change: 'a comment', later: { 'prd.md': 'a1', 'threads.yml': 'b2' }, same: true },
    { change: 'a document', later: { 'prd.md': 'a2', 'threads.yml': 'b1' }, same: false },
    { change: 'a new document', later: { 'prd.md': 'a1', 'delivery.md': 'c1' }, same: false },
    { change: 'a removed document', later: { 'threads.yml': 'b1' }, same: false },
  ])('is $same after a change to $change', ({ later, same }) => {
    const earlier = planFiles({ 'prd.md': 'a1', 'threads.yml': 'b1' })

    expect(planFiles(later).hasSameDocumentsAs(earlier)).toBe(same)
  })
})

describe('PlanFiles.changesSince', () => {
  it('lists the files that are new, changed or removed', () => {
    const earlier = planFiles({ 'prd.md': 'a1', 'delivery.md': 'b1', 'old.md': 'c1' })
    const later = planFiles({ 'prd.md': 'a1', 'delivery.md': 'b2', 'dogfooding.md': 'd1' })

    expect(later.changesSince(earlier)).toStrictEqual({
      written: ['delivery.md', 'dogfooding.md'],
      removed: ['old.md'],
    })
  })
})
