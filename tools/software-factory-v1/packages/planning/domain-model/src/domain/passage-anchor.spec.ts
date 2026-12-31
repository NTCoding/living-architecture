import { describe, expect, it } from 'vitest'
import { PassageAnchor } from './passage-anchor'

function anchorOn(quote: string): PassageAnchor {
  return PassageAnchor.fromSnapshot({ quote, prefix: '', suffix: '', headingPath: '## Decision' })
}

describe('PassageAnchor', () => {
  it('stays attached while the document has the quoted words', () => {
    expect(anchorOn('collaborative review').stateIn('Enable collaborative review here.')).toBe(
      'attached',
    )
  })

  it('stays attached when only the markdown around the words differs', () => {
    expect(anchorOn('Reads the queue once').stateIn('Reads **the queue** once.')).toBe('attached')
  })

  it('is detached once the document no longer has the quoted words', () => {
    expect(anchorOn('collaborative review').stateIn('Enable solo review here.')).toBe('detached')
  })

  it('is detached when a quote without letters or digits is gone', () => {
    expect(anchorOn('→').stateIn('Plan, then build')).toBe('detached')
  })
})
