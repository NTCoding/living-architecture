import { describe, expect, it } from 'vitest'
import { CommentMarker } from './comment-marker'
import { Reviewer } from './agents/reviewer'

describe('CommentMarker', () => {
  it.each([
    [
      'a finding',
      CommentMarker.fromFinding(2, Reviewer.fromName('code-review')),
      '[code-review] Text.',
    ],
    ['an agreed fix', CommentMarker.fromResponse(2, 'agreed'), 'Confirmed with user: Text.'],
    ['a rejection', CommentMarker.fromResponse(2, 'rejected'), '❌ **Rejected**: Text.'],
    ['a finished fix', CommentMarker.fromResponse(2, 'done'), 'Done as planned: Text.'],
    ['an answer', CommentMarker.fromResponse(2, 'answer'), 'Text.'],
  ])('starts the comment of %s with its marker', (_label, marker, rest) => {
    expect(marker.before('Text.')).toBe(`[dev-workflow-v3] [cycle 2] ${rest}`)
  })

  it.each([
    ['[dev-workflow-v3] [cycle 1] [code-review] A finding.', 'finding'],
    ['[bug-scanner] A finding.', 'finding'],
    ['[main-agent] Confirmed with user: valid.', 'agreed'],
    ['[main-agent] ❌ **Rejected**: wrong.', 'rejected'],
    ['[dev-workflow-v3] [cycle 1] Done as planned: moved.', 'done'],
    ['[workflow-orchestrator] Code review started.', 'answer'],
    ['Please rename this.', 'none'],
    ['[nit] Please rename this.', 'none'],
  ])('reads %s as %s', (body, kind) => {
    expect(CommentMarker.parse(body).kind()).toBe(kind)
  })

  it('reads which reviewer raised a finding', () => {
    expect(CommentMarker.parse('[task-check] A finding.').reviewer()).toBe('task-check')
  })

  it.each([
    ['[dev-workflow-v3] [cycle 1] [code-review] A finding.', 'A finding.'],
    ['[main-agent] Confirmed with user: valid.', 'valid.'],
    ['Please rename this.', 'Please rename this.'],
  ])('returns the text of %s without its marker', (body, text) => {
    expect(CommentMarker.parse(body).textAfter(body)).toBe(text)
  })

  it('adds nothing in front of the comment of a person', () => {
    expect(CommentMarker.parse('Hello.').before('Text.')).toBe('Text.')
  })

  it('rejects a cycle number below one', () => {
    expect(() => CommentMarker.fromResponse(0, 'done')).toThrow('Number must be greater than 0')
  })
})
