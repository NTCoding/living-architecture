import type { PlanningStage } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { problemDefinitionDraftBriefing } from './stage-draft-fixtures'
import { stageDraftPrompt } from './stage-prompts'

function promptOf(stage: PlanningStage): string {
  return stageDraftPrompt({ ...problemDefinitionDraftBriefing(), stage })
}

describe('stageDraftPrompt', () => {
  const prompt = promptOf('problem-definition')

  it('shows each question with its answer', () => {
    expect(prompt).toContain('The answers the person has sent you, in the order you asked:')
    expect(prompt).toContain('Q: Who opens the board first?')
    expect(prompt).toContain('A: The maintainer, and nobody else.')
  })

  it.each([
    { rules: 'the rules for every stage', text: '<rules>\n# Rules for every stage\n</rules>' },
    { rules: 'the stage file', text: '### W1 — Who\nThe people affected.\n</rules>' },
  ])('has $rules', ({ text }) => {
    expect(prompt).toContain(text)
  })

  it('leaves out the rules for writing questions', () => {
    expect(prompt).not.toContain('# Interviewing')
  })

  it.each<PlanningStage>(['problem-definition', 'architecture', 'delivery-planning'])(
    'refers to the structure and the check in the stage file of %s',
    (stage) => {
      expect(promptOf(stage)).toContain(
        'Give it the structure under "The document" in the stage file. Then compare your draft with "Check your draft", and correct it before you answer.',
      )
    },
  )

  it.each([
    { rule: 'a question as a heading', text: 'Never use a question from the interview' },
    { rule: 'a question label or an answer label', text: 'a label such as "Q1", "Question 1"' },
    { rule: 'a copied answer', text: 'Never copy an answer as the text of a section.' },
    { rule: 'a sentence about the interview', text: 'such as "Written from your 4 answers."' },
  ])('forbids $rule', ({ text }) => {
    expect(prompt).toContain(text)
  })

  it.each<PlanningStage>(['problem-definition', 'solution-exploration', 'prd'])(
    'only allows paths that exist in the document of %s',
    (stage) => {
      expect(promptOf(stage)).toContain(
        'Only mention a file or a folder that exists in this repository',
      )
    },
  )

  it.each<PlanningStage>(['architecture', 'dogfooding', 'delivery-planning'])(
    'allows a new file in the document of %s',
    (stage) => {
      expect(promptOf(stage)).toContain('When you mention a file that does not exist yet')
    },
  )

  it('ends by asking for the document itself as markdown', () => {
    expect(
      prompt.endsWith(
        'Answer with the document itself, as markdown: no JSON around it, no code fence, and no sentence before or after it.',
      ),
    ).toBe(true)
  })
})
