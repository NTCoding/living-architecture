import { describe, expect, it } from 'vitest'
import { stageDraftPrompt } from './model-stage-writing'
import { deliveryPlanBriefing, problemDefinitionDraftBriefing } from './stage-draft-fixtures'

const DOCUMENT_ANSWER_RULE =
  'Answer with the document itself, as markdown: no JSON around it, no code fence, and no sentence before or after it.'

describe('stageDraftPrompt', () => {
  const prompt = stageDraftPrompt(deliveryPlanBriefing())

  it('includes ordered question-answer pairs in delivery-plan prompt', () => {
    expect(prompt).toContain('The answers the person has sent you, in the order you asked:')
    expect(prompt).toContain('Q: Who opens the board first?')
    expect(prompt).toContain('A: The maintainer, and nobody else.')
  })

  it('names the shape the milestone parser reads', () => {
    expect(prompt).toContain('### M1: <the name of the first milestone the person asked for>')
    expect(prompt).toContain('#### D1.1: <one deliverable that gets that milestone to its end>')
    expect(prompt).toContain('- Acceptance criteria:')
    expect(prompt).toContain(
      '<a condition that is true once this deliverable is done, in the third person or the imperative>',
    )
  })

  it("asks for an acceptance line that is a condition, not the person's own sentence", () => {
    expect(prompt).toContain(
      'Every acceptance line states a condition someone could check once the deliverable is done, in the third person or the imperative',
    )
    expect(prompt).toContain('no acceptance line carries "I", "we", "my", "our" or "us"')
  })

  it('forbids citing nonexistent repository records in delivery-plan prompt', () => {
    expect(prompt).toContain(
      'Name no record nobody created: no "recorded at `…`", no "see the file", no "in `…`", and no repository path that does not already exist.',
    )
  })

  it('forbids citing nonexistent repository records in non-delivery stage prompt', () => {
    expect(stageDraftPrompt(problemDefinitionDraftBriefing())).toContain(
      'A document may point at a decision the person made; it may never cite a file, a directory or a record that is not there',
    )
  })

  it('says the plan names as many milestones as the person named, no more', () => {
    expect(prompt).toContain('One `### M<n>` heading per milestone the person named')
    expect(prompt).toContain('If they named two, the plan has two.')
  })

  it('asks for the document itself as markdown, and not as a field of a JSON answer', () => {
    expect(prompt.endsWith(DOCUMENT_ANSWER_RULE)).toBe(true)
    expect(prompt).not.toContain('{"draft":')
  })

  it('forbids copying questions as headings or answers verbatim as section bodies', () => {
    const prosePrompt = stageDraftPrompt(problemDefinitionDraftBriefing())

    expect(prosePrompt).toContain(
      'Never make a question above a heading, in its own words or in yours',
    )
    expect(prosePrompt).toContain('never write a "Q1", "Question 1" or "A:" label')
    expect(prosePrompt).toContain('it is never a section body copied out as the person typed it')
  })

  it('forbids interview preambles while asking for the document as markdown', () => {
    const prosePrompt = stageDraftPrompt(problemDefinitionDraftBriefing())

    expect(prosePrompt).toContain(
      'Do not open with a line about the interview, such as "Written from your 4 answers."',
    )
    expect(prosePrompt.endsWith(DOCUMENT_ANSWER_RULE)).toBe(true)
  })
})
