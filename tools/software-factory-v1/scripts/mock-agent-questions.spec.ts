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

describe('the wording the agent proposes', () => {
  it('offers the two clauses of a sentence the person wrote as two wordings', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: draftHolding(answer),
    })
    expect(proposal.quote).toBe(answer)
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

  it('offers no wording for a draft that neither names the answer nor says anything in two', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    expect(
      proposalForDraft({
        questions: [questionWith(answer)],
        markdown: draftHolding('Nothing yet.'),
      }),
    ).toBeUndefined()
  })

  it('proposes a sentence of the draft when the draft says the answer in its own words', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    const written = 'The risk is feasibility, and nothing writes that state yet.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: ['# Draft', '', '## Risk review', '', `${written} It stays unproven.`].join('\n'),
    })

    expect(proposal.quote).toBe(written)
    expect(proposal.heading).toBe('Risk review')
  })

  it('prefers the sentence that carries the answer over an earlier sentence of the draft', () => {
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

  it('anchors the proposal to the heading of the section the sentence sits under', () => {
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

  it('anchors to the nearest heading above the sentence, not the heading the draft opens with', () => {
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

  it('offers no wording for a sentence the draft only has inside a code sample', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    expect(
      proposalForDraft({
        questions: [questionWith(answer)],
        markdown: ['# Draft', '', '## Sample', '', '```text', answer, '```'].join('\n'),
      }),
    ).toBeUndefined()
  })

  it('offers no wording for a sentence no heading of the draft stands over', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    expect(
      proposalForDraft({ questions: [questionWith(answer)], markdown: `${answer}\n` }),
    ).toBeUndefined()
  })

  it('offers no wording for a sentence the draft only has as a heading', () => {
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

describe('the quote the first attempt is titled with', () => {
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
})

describe('the quote a follow-up is asked with', () => {
  const LONG_ANSWER =
    'Every morning, and again after the agents have run overnight, I read every epic on the board to find the one that is waiting on me.'

  it('quotes an answer that holds no full stop as it was written', () => {
    expect(
      followUpQuestions({
        stage: 'problem-definition',
        questions: [{ ...questionWith('A maintainer, and nobody else'), id: 'q-who' }],
      }).map((question) => question.question),
    ).toStrictEqual([
      'You wrote “A maintainer, and nobody else”. Who signs off on a change that person asks for?',
    ])
  })

  it('quotes the answer it came from, shortened at a place the phrase ends', () => {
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

describe('the first attempt a stage without a document before it cannot make', () => {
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
