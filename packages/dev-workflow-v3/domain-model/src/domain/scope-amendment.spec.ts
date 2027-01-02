import { describe, expect, it } from 'vitest'
import { ScopeAmendment } from './scope-amendment'

const amendment = ScopeAmendment.parse(['Also renames the port, because its name was wrong.'])

describe('ScopeAmendment', () => {
  it('adds its own section at the end of the body', () => {
    expect(amendment.recordedIn('## Description\n\nText.')).toBe(
      '## Description\n\nText.\n\n## Approved scope amendment\n\n- Also renames the port, because its name was wrong.\n',
    )
  })

  it('adds a later amendment to the section that is already there', () => {
    const body =
      '## Description\n\nText.\n\n## Approved scope amendment\n\n- The first.\n\n## Notes\n\nNone.'

    expect(ScopeAmendment.parse(['The second.']).recordedIn(body)).toBe(
      '## Description\n\nText.\n\n## Approved scope amendment\n\n- The first.\n- The second.\n\n## Notes\n\nNone.',
    )
  })

  it('adds a later amendment to a section that ends the body', () => {
    const body = ScopeAmendment.parse(['The first.']).recordedIn('Text.')

    expect(ScopeAmendment.parse(['The second.']).recordedIn(body)).toBe(
      'Text.\n\n## Approved scope amendment\n\n- The first.\n- The second.\n',
    )
  })

  it('leaves a body that already records it as it is', () => {
    const body = amendment.recordedIn('Text.')

    expect(amendment.recordedIn(body)).toBe(body)
  })

  it('leaves the body as it is when nothing was amended', () => {
    expect(ScopeAmendment.parse([]).recordedIn('Text.')).toBe('Text.')
  })
})
