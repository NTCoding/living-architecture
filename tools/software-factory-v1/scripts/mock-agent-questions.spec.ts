import type { PlanningQuestion } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { type MockProposal, proposalForDraft } from './mock-agent-questions'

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

  it('offers no wording for an answer the draft does not carry', () => {
    const answer = 'Feasibility, because nothing writes that state yet.'
    expect(
      proposalForDraft({
        questions: [questionWith(answer)],
        markdown: draftHolding('Nothing yet.'),
      }),
    ).toBeUndefined()
  })

  it('offers no wording while the question is unanswered', () => {
    expect(
      proposalForDraft({ questions: [QUESTION], markdown: draftHolding('Nothing yet.') }),
    ).toBeUndefined()
  })
})
