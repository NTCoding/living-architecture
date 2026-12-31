import { describe, expect, it } from 'vitest'
import { stageDraftPrompt } from './model-stage-writing'
import { deliveryPlanBriefing, problemDefinitionDraftBriefing } from './stage-draft-fixtures'

const DOCUMENT_ANSWER_RULE =
  'Answer with the document itself, as markdown: no JSON around it, no code fence, and no sentence before or after it.'

describe('stageDraftPrompt', () => {
  const prompt = stageDraftPrompt(deliveryPlanBriefing())

  it('shows each question with its answer', () => {
    expect(prompt).toContain('The answers the person has sent you, in the order you asked:')
    expect(prompt).toContain('Q: Who opens the board first?')
    expect(prompt).toContain('A: The maintainer, and nobody else.')
  })

  it('shows the milestone format that the parser reads', () => {
    expect(prompt).toContain('### M1: <the name of the first milestone the person asked for>')
    expect(prompt).toContain('#### D1.1: <one deliverable that gets that milestone to its end>')
    expect(prompt).toContain('- Acceptance criteria:')
    expect(prompt).toContain(
      '<a condition that is true once this deliverable is done, in the third person or the imperative>',
    )
  })

  it('asks for an acceptance line that states a condition someone can check', () => {
    expect(prompt).toContain(
      'Every acceptance line states a condition someone could check once the deliverable is done, in the third person or the imperative',
    )
  })

  it('forbids the first person in an acceptance line', () => {
    expect(prompt).toContain('no acceptance line carries "I", "we", "my", "our" or "us"')
  })

  it('forbids a delivery plan that cites a record that does not exist', () => {
    expect(prompt).toContain(
      'Name no record nobody created: no "recorded at `…`", no "see the file", no "in `…`", and no repository path that does not already exist.',
    )
  })

  it('forbids a problem definition that cites a record that does not exist', () => {
    expect(stageDraftPrompt(problemDefinitionDraftBriefing())).toContain(
      'A document may point at a decision the person made; it may never cite a file, a directory or a record that is not there',
    )
  })

  it('asks for one milestone heading per milestone the person named', () => {
    expect(prompt).toContain('One `### M<n>` heading per milestone the person named')
    expect(prompt).toContain('If they named two, the plan has two.')
  })

  it.each([
    { stage: 'delivery-planning', stagePrompt: prompt },
    {
      stage: 'problem-definition',
      stagePrompt: stageDraftPrompt(problemDefinitionDraftBriefing()),
    },
  ])('ends by asking for the $stage document itself as markdown', ({ stagePrompt }) => {
    expect(stagePrompt.endsWith(DOCUMENT_ANSWER_RULE)).toBe(true)
  })

  it('does not ask for the document as a field of a JSON answer', () => {
    expect(prompt).not.toContain('{"draft":')
  })

  it('forbids a question of the interview as a heading', () => {
    expect(stageDraftPrompt(problemDefinitionDraftBriefing())).toContain(
      'Never make a question above a heading, in its own words or in yours',
    )
  })

  it('forbids a question label or an answer label', () => {
    expect(stageDraftPrompt(problemDefinitionDraftBriefing())).toContain(
      'never write a "Q1", "Question 1" or "A:" label',
    )
  })

  it('forbids an answer that is copied out as the body of a section', () => {
    expect(stageDraftPrompt(problemDefinitionDraftBriefing())).toContain(
      'it is never a section body copied out as the person typed it',
    )
  })

  it('forbids an opening line about the interview', () => {
    expect(stageDraftPrompt(problemDefinitionDraftBriefing())).toContain(
      'Do not open with a line about the interview, such as "Written from your 4 answers."',
    )
  })
})
