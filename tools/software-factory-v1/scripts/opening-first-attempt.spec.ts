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
  it('shortens a phrase at a place a phrase ends, rather than in the middle of one', () => {
    const attempt = firstAttemptFrom(
      'The maintainer who runs this repository alone, and today they scroll every epic to find the one waiting on them.',
      'solution-exploration',
    )

    expect(attempt.title).toBe(
      'Three options I would try, from “The maintainer who runs this repository alone…”',
    )
  })

  it('drops a word a phrase cannot end on, so the shortening does not stop short of it', () => {
    const attempt = firstAttemptFrom(
      'Every morning, and again at night once the agents have run.',
      'solution-exploration',
    )

    expect(attempt.title).toBe(
      'Three options I would try, from “Every morning, and again at night once the agents…”',
    )
  })

  it('quotes a phrase that fits as it was written, with no ellipsis', () => {
    const attempt = firstAttemptFrom('Nobody can see the flow.', 'solution-exploration')

    expect(attempt.title).toBe('Three options I would try, from “Nobody can see the flow”')
  })

  it('refuses to attempt the work when there is no document before it', () => {
    expect(() =>
      openingFirstAttempt({ stage: 'solution-exploration', previousMarkdown: undefined }),
    ).toThrow(MissingFirstAttemptSourceError)
  })

  it('refuses to attempt the work when the document before it holds no section', () => {
    expect(() =>
      openingFirstAttempt({
        stage: 'solution-exploration',
        previousMarkdown: '# Waiting On Me Queue\n\nWritten from your 6 answers.',
      }),
    ).toThrow(MissingFirstAttemptSourceError)
  })

  it('refuses to attempt the work when that document holds no paragraph under its first section', () => {
    expect(() =>
      openingFirstAttempt({
        stage: 'solution-exploration',
        previousMarkdown: '# Waiting On Me Queue\n\n## Only a heading\n',
      }),
    ).toThrow(MissingFirstAttemptSourceError)
  })

  it('opens a stage that asks nothing without a block', () => {
    expect(
      openingFirstAttempt({
        stage: 'task-creation',
        previousMarkdown: documentWithFirstParagraph('Nobody can see the flow.'),
      }),
    ).toBeUndefined()
  })

  it('opens a stage that asks but reads no earlier document without a block', () => {
    expect(
      openingFirstAttempt({
        stage: 'problem-definition',
        previousMarkdown: documentWithFirstParagraph('Nobody can see the flow.'),
      }),
    ).toBeUndefined()
  })

  it('quotes a whole first word that is wider than the phrase the block has room for', () => {
    const attempt = firstAttemptFrom(`${LONG_URL} holds the page.`, 'solution-exploration')

    expect(attempt.title).toBe(`Three options I would try, from “${LONG_URL}…”`)
  })

  it('quotes a phrase that holds no place to cut at all, rather than cutting inside a word', () => {
    const attempt = firstAttemptFrom(LONG_URL, 'solution-exploration')

    expect(attempt.title).toBe(`Three options I would try, from “${LONG_URL}…”`)
  })
})
