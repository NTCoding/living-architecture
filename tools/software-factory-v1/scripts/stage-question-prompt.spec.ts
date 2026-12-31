import { describe, expect, it } from 'vitest'
import { problemDefinitionBriefing } from './__fixtures__/problem-definition-briefing'
import { stageQuestionPrompt } from './stage-prompts'
import type { StageContext } from './stage-writing'

const PROBLEM_DEFINITION_AND_SOLUTION_EXPLORATION: StageContext['approvedArtefacts'] = [
  { documentType: 'problem-definition', markdown: '# The board\n\nNobody sees it.\n' },
  { documentType: 'solution-exploration', markdown: '# The badge\n' },
]

const DOCUMENT_OF_12050_CHARACTERS: StageContext['approvedArtefacts'] = [
  { documentType: 'problem-definition', markdown: 'A'.repeat(12_050) },
]

function promptOf(briefing: Partial<StageContext> = {}): string {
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

  it.each([
    { rules: 'the rules for every stage', text: '<rules>\n# Rules for every stage\n</rules>' },
    { rules: 'the stage file', text: '### W1 — Who\nThe people affected.\n</rules>' },
    { rules: 'the rules for writing questions', text: '<rules>\n# Interviewing\n</rules>' },
  ])('has $rules', ({ text }) => {
    expect(promptOf()).toContain(text)
  })

  it('asks for exactly 4 questions', () => {
    expect(promptOf()).toContain('Write the 4 questions this stage opens on, for this epic.')
    expect(promptOf()).toContain('with exactly 4 questions')
  })

  it('shows the JSON shape of the answer', () => {
    expect(promptOf()).toContain('{"questions":[{"id":"...","question":"...","why":"..."}]}')
  })

  it('shows every approved document in order, between tags of its own', () => {
    expect(
      promptOf({ stage: 'prd', approvedArtefacts: PROBLEM_DEFINITION_AND_SOLUTION_EXPLORATION }),
    ).toContain(
      [
        'The documents approved before this stage, in the order they were approved:',
        '',
        '<document type="problem-definition">',
        '# The board\n\nNobody sees it.',
        '</document>',
        '',
        '<document type="solution-exploration">',
        '# The badge',
        '</document>',
      ].join('\n'),
    )
  })

  it('shows the file of an approved document', () => {
    expect(
      promptOf({
        approvedArtefacts: PROBLEM_DEFINITION_AND_SOLUTION_EXPLORATION,
        paths: [{ documentType: 'problem-definition', path: 'planning/problem-definition.md' }],
      }),
    ).toContain('<document type="problem-definition" file="planning/problem-definition.md">')
  })

  it('does not mention approved documents when there are none', () => {
    expect(promptOf()).not.toContain('The documents approved before this stage')
  })

  it('has the whole of a long approved document', () => {
    expect(promptOf({ approvedArtefacts: DOCUMENT_OF_12050_CHARACTERS })).toContain(
      'A'.repeat(12_050),
    )
  })
})
