import type {
  AgentFirstAttempt,
  PlanningStage,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { MissingFirstAttemptSourceError, openingFirstAttempt } from './opening-first-attempt'

const LONG_URL =
  'https://example.com/a-path-that-goes-on-longer-than-the-phrase-the-block-has-room-for'

function documentWithFirstParagraph(paragraph: string): string {
  return [
    '# Waiting On Me Queue 81011',
    '',
    'Written from your 6 answers.',
    '',
    '## When you say an epic is waiting on you, what is actually stuck until you pick it up?',
    '',
    paragraph,
    '',
  ].join('\n')
}

class MissingFirstAttemptError extends Error {
  constructor(stage: PlanningStage) {
    super(`The agent opened ${stage} without the first attempt the test expects.`)
    this.name = 'MissingFirstAttemptError'
  }
}

function firstAttemptFrom(paragraph: string, stage: PlanningStage): AgentFirstAttempt {
  const attempt = openingFirstAttempt({
    stage,
    previousMarkdown: documentWithFirstParagraph(paragraph),
  })
  if (attempt === undefined) {
    throw new MissingFirstAttemptError(stage)
  }
  return attempt
}

describe('openingFirstAttempt', () => {
  it('shortens a long phrase at the end of a clause', () => {
    const attempt = firstAttemptFrom(
      'The maintainer who runs this repository alone, and today they scroll every epic to find the one waiting on them.',
      'solution-exploration',
    )

    expect(attempt.title).toBe(
      'Three options I would try, from “The maintainer who runs this repository alone…”',
    )
  })

  it('does not end a shortened phrase on the word have', () => {
    const attempt = firstAttemptFrom(
      'Every morning, and again at night once the agents have run.',
      'solution-exploration',
    )

    expect(attempt.title).toBe(
      'Three options I would try, from “Every morning, and again at night once the agents…”',
    )
  })

  it('quotes a short phrase without an ellipsis', () => {
    const attempt = firstAttemptFrom('Nobody can see the flow.', 'solution-exploration')

    expect(attempt.title).toBe('Three options I would try, from “Nobody can see the flow”')
  })

  it('throws MissingFirstAttemptSourceError without an earlier document', () => {
    expect(() =>
      openingFirstAttempt({ stage: 'solution-exploration', previousMarkdown: undefined }),
    ).toThrow(MissingFirstAttemptSourceError)
  })

  it('throws MissingFirstAttemptSourceError for an earlier document without a section', () => {
    expect(() =>
      openingFirstAttempt({
        stage: 'solution-exploration',
        previousMarkdown: '# Waiting On Me Queue\n\nWritten from your 6 answers.',
      }),
    ).toThrow(MissingFirstAttemptSourceError)
  })

  it('throws MissingFirstAttemptSourceError for a first section without a paragraph', () => {
    expect(() =>
      openingFirstAttempt({
        stage: 'solution-exploration',
        previousMarkdown: '# Waiting On Me Queue\n\n## Only a heading\n',
      }),
    ).toThrow(MissingFirstAttemptSourceError)
  })

  it('returns undefined for task-creation', () => {
    expect(
      openingFirstAttempt({
        stage: 'task-creation',
        previousMarkdown: documentWithFirstParagraph('Nobody can see the flow.'),
      }),
    ).toBeUndefined()
  })

  it('returns undefined for problem-definition', () => {
    expect(
      openingFirstAttempt({
        stage: 'problem-definition',
        previousMarkdown: documentWithFirstParagraph('Nobody can see the flow.'),
      }),
    ).toBeUndefined()
  })

  it('quotes the whole first word when that word alone is too long', () => {
    const attempt = firstAttemptFrom(`${LONG_URL} holds the page.`, 'solution-exploration')

    expect(attempt.title).toBe(`Three options I would try, from “${LONG_URL}…”`)
  })

  it('quotes the whole phrase when it is one long word', () => {
    const attempt = firstAttemptFrom(LONG_URL, 'solution-exploration')

    expect(attempt.title).toBe(`Three options I would try, from “${LONG_URL}…”`)
  })
})
