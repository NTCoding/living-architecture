import { describe, expect, it } from 'vitest'
import { problemDefinitionBriefing } from './__fixtures__/problem-definition-briefing'
import { stageQuestionPrompt } from './model-stage-writing'
import type { StageQuestionBriefing } from './stage-writing'

const FIRST_ATTEMPT = {
  title: 'Three options I would try',
  lines: ['Show it where the person already looks.'],
}

const PROBLEM_DEFINITION_AND_SOLUTION_EXPLORATION: StageQuestionBriefing['approvedArtefacts'] = [
  { documentType: 'problem-definition', markdown: '# problem-definition\n\nNobody sees it.\n' },
  { documentType: 'solution-exploration', markdown: '# solution-exploration\n' },
]

const DOCUMENT_OF_12050_CHARACTERS: StageQuestionBriefing['approvedArtefacts'] = [
  { documentType: 'problem-definition', markdown: 'A'.repeat(12_050) },
]

const APPROVAL_CHECKS = '## Approval checks\n\n- The PRD names one decision.\n'

function promptOf(briefing: Partial<StageQuestionBriefing> = {}): string {
  return stageQuestionPrompt({ ...problemDefinitionBriefing(), ...briefing })
}

describe('stageQuestionPrompt', () => {
  it('states the stage, the title and the summary of the epic', () => {
    expect(promptOf()).toContain('the epic has reached problem-definition')
    expect(promptOf()).toContain('Title: A board nobody can read')
    expect(promptOf()).toContain(
      'Summary: The board shows every epic at once, so the one that needs work is lost.',
    )
  })

  it('states the objectives of the stage', () => {
    expect(promptOf()).toContain('### W1 — Who')
    expect(promptOf()).toContain('The people affected.')
  })

  it('asks for exactly 4 questions', () => {
    expect(promptOf()).toContain('Write the 4 questions this stage opens on')
    expect(promptOf()).toContain('with exactly 4 questions')
  })

  it('shows the JSON shape of the answer', () => {
    expect(promptOf()).toContain('{"questions":[{"id":"...","question":"...","why":"..."}]}')
  })

  it('shows the first attempt of the agent when there is one', () => {
    const prompt = promptOf({ firstAttempt: FIRST_ATTEMPT })

    expect(prompt).toContain('Your own first attempt at this stage')
    expect(prompt).toContain('Three options I would try')
    expect(prompt).toContain('Show it where the person already looks.')
  })

  it('does not mention a first attempt when there is none', () => {
    expect(promptOf()).not.toContain('Your own first attempt')
  })

  it('shows every approved document under a heading of its own', () => {
    const prompt = promptOf({
      stage: 'prd',
      approvedArtefacts: PROBLEM_DEFINITION_AND_SOLUTION_EXPLORATION,
    })

    expect(prompt).toContain(
      'The documents approved before this stage, in the order they were approved:',
    )
    expect(prompt).toContain('### problem-definition\n\n# problem-definition\n\nNobody sees it.')
    expect(prompt).toContain('### solution-exploration\n\n# solution-exploration\n')
  })

  it('does not mention approved documents when there are none', () => {
    expect(promptOf()).not.toContain('The documents approved before this stage')
  })

  it('does not say that it cut a short document', () => {
    expect(
      promptOf({ approvedArtefacts: PROBLEM_DEFINITION_AND_SOLUTION_EXPLORATION }),
    ).not.toContain('characters that the interview leaves out')
  })

  it('cuts an approved document after 12000 characters', () => {
    const prompt = promptOf({ approvedArtefacts: DOCUMENT_OF_12050_CHARACTERS })

    expect(prompt).toContain('A'.repeat(12_000))
    expect(prompt).not.toContain('A'.repeat(12_001))
  })

  it('states how many characters of a long document it left out', () => {
    const prompt = promptOf({ approvedArtefacts: DOCUMENT_OF_12050_CHARACTERS })

    expect(prompt).toContain('continues for 50 characters that the interview leaves out')
    expect(prompt).toContain('it carries 12000 of each document')
  })

  it('states the approval checks of the document', () => {
    const prompt = promptOf({ stage: 'prd', approvalChecks: APPROVAL_CHECKS })

    expect(prompt).toContain(
      'The approval checks the person will apply to the document this stage writes. They decide nothing about which questions you ask, but keep them in view, so an answer that cannot survive them is challenged now:',
    )
    expect(prompt).toContain('## Approval checks\n\n- The PRD names one decision.')
  })

  it('puts the approval checks after the objectives', () => {
    const prompt = promptOf({ stage: 'prd', approvalChecks: APPROVAL_CHECKS })

    expect(prompt.indexOf('### W1 — Who')).toBeLessThan(prompt.indexOf('## Approval checks'))
  })

  it('does not mention approval checks for a stage that has none', () => {
    expect(promptOf()).not.toContain('The approval checks the person will apply')
  })
})
