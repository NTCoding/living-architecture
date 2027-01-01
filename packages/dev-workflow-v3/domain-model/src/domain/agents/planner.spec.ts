import { describe, expect, it } from 'vitest'
import { Planner } from './planner'

describe('Planner', () => {
  it('is the planner agent', () => {
    expect(Planner.singleton().name()).toBe('planner')
  })

  it('carries the planner brief', () => {
    expect(Planner.singleton().brief()).toContain(
      'You are the planner in a software factory workflow.',
    )
  })

  it('treats the issue as approved', () => {
    expect(Planner.singleton().brief()).toContain('Do not re-review the issue')
  })

  it('asks for one todo item per unit of work', () => {
    expect(Planner.singleton().brief()).toContain(
      'one item per unit of work, each small enough to finish and verify on its own',
    )
  })

  it('asks for items with a short name and a full description', () => {
    const brief = Planner.singleton().brief()

    expect(brief).toContain(
      'each item has a short name, the section title describing the todo, and a description',
    )
    expect(brief).toContain('"items"')
  })

  it('asks for a summary for the person who approves the plan', () => {
    expect(Planner.singleton().brief()).toContain('Write a summary for them')
  })

  it('makes the planner check what the issue builds on', () => {
    expect(Planner.singleton().brief()).toContain(
      'check yourself that the code has everything the issue builds on',
    )
  })

  it('asks for every difference from the issue', () => {
    expect(Planner.singleton().brief()).toContain('"scopeChanges"')
  })
})
