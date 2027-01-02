import type { PlanningQuestion } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { proposalForDraft, type MockProposal } from './draft-proposal'

const QUESTION: PlanningQuestion = {
  id: 'q-risk',
  round: 1,
  question: 'What goes wrong today?',
}

class ExpectedProposalError extends Error {
  constructor() {
    super('The agent has no comment on a sentence that could be two.')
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
  return body.slice(body.indexOf('“') + 1, body.indexOf('”')).split(/(?<=\.) /u)
}

describe('proposalForDraft', () => {
  it('quotes the sentence of the person that it can split', () => {
    const answer = 'I open every epic, and that takes ten minutes.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: draftHolding(answer),
    })
    expect(proposal.quote).toBe(answer)
  })

  it('writes the two clauses of a sentence as two sentences', () => {
    const answer = 'I open every epic, and that takes ten minutes.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: draftHolding(answer),
    })
    expect(wordingsOffered(proposal.body)).toStrictEqual([
      'I open every epic.',
      'That takes ten minutes.',
    ])
  })

  it('offers no wording when no sentence of the draft can be split', () => {
    const answer = 'I open every epic.'
    expect(
      proposalForDraft({ questions: [questionWith(answer)], markdown: draftHolding(answer) }),
    ).toBeUndefined()
  })

  it('offers no wording when a part of the sentence is too short for a sentence', () => {
    const answer = 'Every morning, and every evening too.'
    expect(
      proposalForDraft({ questions: [questionWith(answer)], markdown: draftHolding(answer) }),
    ).toBeUndefined()
  })

  it('offers no wording for a draft of one short sentence that is not the answer', () => {
    const answer = 'I open every epic, and that takes ten minutes.'
    expect(
      proposalForDraft({
        questions: [questionWith(answer)],
        markdown: draftHolding('Nothing yet.'),
      }),
    ).toBeUndefined()
  })

  it('quotes the sentence of the draft that says the answer in other words', () => {
    const answer = 'I open every epic, and that takes ten minutes.'
    const written = 'The maintainer opens every epic, and that takes ten minutes.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: ['# Draft', '', '## Risk review', '', `${written} It happens every morning.`].join(
        '\n',
      ),
    })

    expect(proposal.quote).toBe(written)
    expect(proposal.heading).toBe('Risk review')
  })

  it('quotes the sentence with the answer when an earlier sentence can be split too', () => {
    const answer = 'I open every epic, and that takes ten minutes.'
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
    const answer = 'I open every epic, and that takes ten minutes.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: [
        '# Find the epic that waits on me',
        '',
        '## Risk review',
        '',
        `${answer} It happens every morning.`,
        '',
        '## Rejected options',
        '',
        'A second list beside the board, and a second panel below it.',
      ].join('\n'),
    })

    expect(proposal.heading).toBe('Risk review')
    expect(proposal.quote).toBe(answer)
  })

  it('anchors the proposal to the nearest heading above the sentence', () => {
    const answer = 'I open every epic, and that takes ten minutes.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: [
        '# Find the epic that waits on me',
        '',
        '## Risky assumptions',
        '',
        '### The board is crowded',
        '',
        answer,
      ].join('\n'),
    })

    expect(proposal.heading).toBe('The board is crowded')
  })

  it('quotes a list item without its list marker', () => {
    const answer = 'I open every epic, and that takes ten minutes.'
    const proposal = proposalFor({
      questions: [questionWith(answer)],
      markdown: draftHolding(`- ${answer}`).replace('# Draft', '# Draft\n\n## Today'),
    })

    expect(proposal.quote).toBe(answer)
  })

  it('offers no wording for a sentence with three clauses', () => {
    const answer = 'I open every epic, and I read its page, so that takes ten minutes.'
    expect(
      proposalForDraft({ questions: [questionWith(answer)], markdown: draftHolding(answer) }),
    ).toBeUndefined()
  })

  it('offers no wording for a sentence that is only in a code sample', () => {
    const answer = 'I open every epic, and that takes ten minutes.'
    expect(
      proposalForDraft({
        questions: [questionWith(answer)],
        markdown: ['# Draft', '', '## Sample', '', '```text', answer, '```'].join('\n'),
      }),
    ).toBeUndefined()
  })

  it('offers no wording for a sentence without a heading above it', () => {
    const answer = 'I open every epic, and that takes ten minutes.'
    expect(
      proposalForDraft({ questions: [questionWith(answer)], markdown: `${answer}\n` }),
    ).toBeUndefined()
  })

  it('offers no wording for a sentence that is only a heading', () => {
    const answer = 'I open every epic, and that takes ten minutes.'
    expect(
      proposalForDraft({
        questions: [questionWith(answer)],
        markdown: ['# Draft', '', `## ${answer}`, '', 'Nothing else.'].join('\n'),
      }),
    ).toBeUndefined()
  })
})
