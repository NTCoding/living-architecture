import { describe, expect, it } from 'vitest'
import { problemDefinitionFollowUpBriefing } from './__fixtures__/problem-definition-briefing'
import { stageFollowUpPrompt } from './model-stage-writing'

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

  it('states the objectives of the stage', () => {
    expect(prompt).toContain('### W1 — Who')
    expect(prompt).toContain('The people affected.')
  })

  it('asks for exactly 2 questions', () => {
    expect(prompt).toContain('Write the 2 questions you still need answered')
    expect(prompt).toContain('with exactly 2 questions')
  })

  it('asks for questions that quote the answer they came from', () => {
    expect(prompt).toContain('Each question quotes the answer it came from')
  })

  it('forbids a question that an answer already settles', () => {
    expect(prompt).toContain('Do not ask again what an answer above already says.')
  })

  it('shows an approved document under a heading of its own', () => {
    const withArtefacts = stageFollowUpPrompt({
      ...problemDefinitionFollowUpBriefing(),
      stage: 'prd',
      approvedArtefacts: [
        {
          documentType: 'problem-definition',
          markdown: '# problem-definition\n\nNobody sees it.\n',
        },
      ],
    })

    expect(withArtefacts).toContain('### problem-definition\n\n# problem-definition')
  })

  it('states the approval checks of the document', () => {
    const withChecks = stageFollowUpPrompt({
      ...problemDefinitionFollowUpBriefing(),
      stage: 'prd',
      approvalChecks: '## Approval checks\n\n- The PRD names one decision.\n',
    })

    expect(withChecks).toContain('The approval checks the person will apply')
    expect(withChecks).toContain('## Approval checks\n\n- The PRD names one decision.')
  })

  it('does not mention a first attempt', () => {
    expect(prompt).not.toContain('Your own first attempt')
  })
})
