import type {
  AgentFirstAttempt,
  PlanningQuestion,
  PlanningStage,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import {
  followUpQuestions,
  MissingFirstAttemptSourceError,
  type MockProposal,
  openingFirstAttempt,
  proposalForDraft,
} from './mock-agent-questions'

const QUESTION: PlanningQuestion = {
  id: 'q-risk',
  round: 1,
  question: 'Which of these would sink it?',
}

class ExpectedProposalError extends Error {
  constructor() {
    super('The agent proposed no wording for a sentence it can split into two.')
    this.name = 'ExpectedProposalError'
  }
}

function questionWith(answer: string): PlanningQuestion {
  return { ...QUESTION, answer }
}

function draftHolding(text: string): string {
  return `# Draft\n\nWritten from your 1 answers.\n\n${text}\n`
}

function proposalFor(input: {
  readonly questions: readonly PlanningQuestion[]
  readonly markdown: string
}): MockProposal {
  const proposal = proposalForDraft(input)
  if (proposal === undefined) {
    throw new ExpectedProposalError()
  }
  return proposal
}

function wordingsOffered(body: string): readonly string[] {
  return [...body.matchAll(/^\d\. “(.+)”$/gmu)].flatMap((match) =>
    match[1] === undefined ? [] : [match[1]],
  )
}

describe('proposalForDraft', () => {
  it('quotes the sentence of the person that it can split', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: draftHolding(answer),
    })
    expect(proposal.quote).toBe(answer)
  })

  it('offers the two clauses of a sentence as two wordings', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: draftHolding(answer),
    })
    expect(wordingsOffered(proposal.body)).toStrictEqual([
      'Feasibility.',
      'Nothing writes that state yet.',
    ])
  })

  it('offers no wording when no sentence of the draft can be split', () => {
    const answer = 'Feasibility worries me most.'
    expect(
      proposalForDraft({ questions: [questionWith(answer)], markdown: draftHolding(answer) }),
    ).toBeUndefined()
  })

  it('offers no wording when the sentence splits into an empty clause', () => {
    const answer = ', and then nothing is written at all.'
    expect(
      proposalForDraft({ questions: [questionWith(answer)], markdown: draftHolding(answer) }),
    ).toBeUndefined()
  })

  it('offers no wording for a draft of one short sentence that is not the answer', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    expect(
      proposalForDraft({
        questions: [questionWith(answer)],
        markdown: draftHolding('Nothing yet.'),
      }),
    ).toBeUndefined()
  })

  it('quotes the sentence of the draft that says the answer in other words', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    const written = 'The risk is feasibility, and nothing writes that state yet.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: ['# Draft', '', '## Risk review', '', `${written} It stays unproven.`].join('\n'),
    })

    expect(proposal.quote).toBe(written)
    expect(proposal.heading).toBe('Risk review')
  })

  it('quotes the sentence with the answer when an earlier sentence can be split too', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: [
        '# Draft',
        '',
        '## Opening',
        '',
        'The board is crowded, and every epic looks the same.',
        '',
        '## Risk review',
        '',
        answer,
      ].join('\n'),
    })

    expect(proposal.quote).toBe(answer)
    expect(proposal.heading).toBe('Risk review')
  })

  it('offers no wording while the question is unanswered', () => {
    expect(
      proposalForDraft({ questions: [QUESTION], markdown: draftHolding('Nothing yet.') }),
    ).toBeUndefined()
  })

  it('anchors the proposal to the heading of the section with the sentence', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: [
        '# A queue that names the waiting epic',
        '',
        '## Risk review',
        '',
        `${answer} Nothing here is proven yet.`,
        '',
        '## Rejected options',
        '',
        'A second list, and a second panel.',
      ].join('\n'),
    })

    expect(proposal.heading).toBe('Risk review')
    expect(proposal.quote).toBe(answer)
  })

  it('anchors the proposal to the nearest heading above the sentence', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: [
        '# A queue that names the waiting epic',
        '',
        '## Risky assumptions',
        '',
        '### The board can be read in one pass',
        '',
        answer,
      ].join('\n'),
    })

    expect(proposal.heading).toBe('The board can be read in one pass')
  })

  it('offers no wording for a sentence that is only in a code sample', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    expect(
      proposalForDraft({
        questions: [questionWith(answer)],
        markdown: ['# Draft', '', '## Sample', '', '```text', answer, '```'].join('\n'),
      }),
    ).toBeUndefined()
  })

  it('offers no wording for a sentence without a heading above it', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    expect(
      proposalForDraft({ questions: [questionWith(answer)], markdown: `${answer}\n` }),
    ).toBeUndefined()
  })

  it('offers no wording for a sentence that is only a heading', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    expect(
      proposalForDraft({
        questions: [questionWith(answer)],
        markdown: ['# Draft', '', `## ${answer}`, '', 'Nothing else.'].join('\n'),
      }),
    ).toBeUndefined()
  })
})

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

describe('followUpQuestions', () => {
  const LONG_ANSWER =
    'Every morning, and again after the agents have run overnight, I read every epic on the board to find the one that is waiting on me.'

  it('quotes a short answer in full', () => {
    expect(
      followUpQuestions({
        stage: 'problem-definition',
        questions: [{ ...questionWith('A maintainer, and nobody else'), id: 'q-who' }],
      }).map((question) => question.question),
    ).toStrictEqual([
      'You wrote “A maintainer, and nobody else”. Who signs off on a change that person asks for?',
    ])
  })

  it('shortens a long answer in the question that quotes it', () => {
    expect(
      followUpQuestions({
        stage: 'problem-definition',
        questions: [{ ...questionWith(LONG_ANSWER), id: 'q-who' }],
      }).map((question) => question.question),
    ).toStrictEqual([
      `You wrote “Every morning, and again after the agents have run overnight, I read every epic on the board to find the one…”. Who signs off on a change that person asks for?`,
    ])
  })
})

const LONG_URL =
  'https://example.com/a-path-that-goes-on-longer-than-the-phrase-the-block-has-room-for'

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
