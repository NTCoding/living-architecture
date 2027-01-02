import { describe, expect, it } from 'vitest'
import { PersonWords } from './person-words'

describe('PersonWords', () => {
  it('reminds an agent of everything that the person said, oldest first', () => {
    expect(PersonWords.from(['Do less.', 'Keep the port.']).reminder()).toStrictEqual([
      'This is everything that the person said before, oldest first:',
      '<person>\nDo less.\n</person>',
      '<person>\nKeep the port.\n</person>',
      '',
    ])
  })

  it('does not remind an agent when the person said nothing', () => {
    expect(PersonWords.from([]).reminder()).toStrictEqual([])
  })
})
