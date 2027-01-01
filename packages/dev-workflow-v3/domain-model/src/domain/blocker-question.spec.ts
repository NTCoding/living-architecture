import { describe, expect, it } from 'vitest'
import { BlockerQuestion } from './blocker-question'

const asked = {
  question: 'Do the old snapshots have to stay readable?',
  situation: 'A snapshot needs 2 more fields. The files that exist already do not have them.',
  options: [
    { choice: 'Throw the old ones away', consequence: 'Workflows that are halfway start again.' },
    { choice: 'Convert them', consequence: 'Nothing starts again, but it takes a day longer.' },
  ],
  recommendation: 'Throw the old ones away. Nobody has released this yet.',
}

describe('BlockerQuestion', () => {
  it('gives the person the situation, the options and the recommendation', () => {
    expect(BlockerQuestion.parse(asked).text()).toBe(
      [
        'Do the old snapshots have to stay readable?',
        '',
        'A snapshot needs 2 more fields. The files that exist already do not have them.',
        '',
        '- **Throw the old ones away**: Workflows that are halfway start again.',
        '- **Convert them**: Nothing starts again, but it takes a day longer.',
        '',
        'The agent recommends: Throw the old ones away. Nobody has released this yet.',
      ].join('\n'),
    )
  })

  it('leaves out the options and the recommendation when there are none', () => {
    const question = BlockerQuestion.parse({ ...asked, options: [], recommendation: null })

    expect(question.text()).toBe(
      'Do the old snapshots have to stay readable?\n\nA snapshot needs 2 more fields. The files that exist already do not have them.',
    )
  })

  it.each(['question', 'situation'])('rejects a question with an empty %s', (field) => {
    expect(() => BlockerQuestion.parse({ ...asked, [field]: ' ' })).toThrow(
      'String must contain at least 1 character(s)',
    )
  })

  it('knows a question that an agent filled in', () => {
    expect(BlockerQuestion.parseIfKnown(asked)?.text()).toContain('Do the old snapshots')
  })

  it('does not know a question without its situation', () => {
    expect(BlockerQuestion.parseIfKnown({ question: 'Which port?' })).toBeNull()
  })
})
