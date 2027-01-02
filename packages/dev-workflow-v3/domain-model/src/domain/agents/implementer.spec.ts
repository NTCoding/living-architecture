import { describe, expect, it } from 'vitest'
import { Implementer } from './implementer'

describe('Implementer', () => {
  it('is the implementer agent', () => {
    expect(Implementer.singleton().name()).toBe('implementer')
  })

  it('carries the implementer brief', () => {
    expect(Implementer.singleton().brief()).toContain(
      'You are the implementer in a software factory workflow.',
    )
  })

  it('requires the conventions before the implementer writes code', () => {
    expect(Implementer.singleton().brief()).toContain('- docs/conventions/software-design.md')
  })

  it('asks for the result that the workflow reads', () => {
    expect(Implementer.singleton().brief()).toContain('"outcome": "complete"')
  })

  it('never lets the implementer reject the direction of a person without asking', () => {
    expect(Implementer.singleton().feedbackBrief()).toContain(
      'Never reject it without asking that person first.',
    )
  })

  it('leaves the decision to the person when it plans the responses', () => {
    expect(Implementer.singleton().proposalBrief()).toContain(
      'A person approves your plan before anything changes.',
    )
  })

  it('keeps every planned response short for the person who reads it', () => {
    expect(Implementer.singleton().proposalBrief()).toContain(
      'problem: what is wrong, in one sentence of at most 15 words.',
    )
  })

  it('keeps to what the person agreed', () => {
    expect(Implementer.singleton().agreedFeedbackBrief()).toContain(
      'do not do more than the person agreed to',
    )
  })
})
