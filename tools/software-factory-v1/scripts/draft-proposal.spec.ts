import type { PlanningQuestion } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { proposalForDraft, type MockProposal } from './draft-proposal'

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
