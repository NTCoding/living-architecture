import { describe, expect, it } from 'vitest'
import { problemDefinitionFollowUpBriefing } from './__fixtures__/problem-definition-briefing'
import { stageFollowUpPrompt } from './stage-prompts'

describe('stageFollowUpPrompt', () => {
  const prompt = stageFollowUpPrompt(problemDefinitionFollowUpBriefing())

  it('states the stage and the title of the epic', () => {
    expect(prompt).toContain('the epic has reached problem-definition')
    expect(prompt).toContain('Title: A board nobody can read')
  })

  it('shows each opening question with its answer', () => {
    expect(prompt).toContain('Q: Who opens the board first?')
    expect(prompt).toContain('A: The maintainer, and nobody else.')
  })

  it('lists the answers in the order the questions were asked', () => {
    expect(prompt).toContain('The answers the person has sent you, in the order you asked:')
    expect(prompt.indexOf('Who opens the board first?')).toBeLessThan(
      prompt.indexOf('What goes wrong there?'),
    )
  })

  it.each([
    { rules: 'the rules for every stage', text: '<rules>\n# Rules for every stage\n</rules>' },
    { rules: 'the stage file', text: '### W1 — Who\nThe people affected.\n</rules>' },
    { rules: 'the rules for writing questions', text: '<rules>\n# Interviewing\n</rules>' },
  ])('has $rules', ({ text }) => {
    expect(prompt).toContain(text)
  })

  it('asks for exactly 2 questions', () => {
    expect(prompt).toContain(
      'Write the 2 questions you still need answered before you can write the draft.',
    )
    expect(prompt).toContain('with exactly 2 questions')
  })

  it('asks for questions that quote the answer they are about', () => {
    expect(prompt).toContain(
      'Each question quotes the answer it is about, in the exact words of the person.',
    )
  })

  it('shows an approved document between tags of its own', () => {
    const withArtefacts = stageFollowUpPrompt({
      ...problemDefinitionFollowUpBriefing(),
      stage: 'prd',
      approvedArtefacts: [
        { documentType: 'problem-definition', markdown: '# The board\n\nNobody sees it.\n' },
      ],
    })

    expect(withArtefacts).toContain(
      '<document type="problem-definition">\n# The board\n\nNobody sees it.\n</document>',
    )
  })
})
