import { describe, expect, it } from 'vitest'
import { PullRequestComment } from './pull-request-comment'
import { codeRabbitComment, writtenComment } from './__fixtures__/pull-request-test-fixtures'

const finding = '[dev-workflow-v3] [cycle 1] [code-review] A finding.'

describe('PullRequestComment', () => {
  it.each([
    ['the comment of an owner', writtenComment(), 'person'],
    [
      'the comment of the account that runs the factory',
      writtenComment({ association: 'NONE', writtenByThisAccount: true }),
      'person',
    ],
    ['a finding of a reviewer', writtenComment({ body: finding }), 'agent'],
    ['the comment of CodeRabbit', codeRabbitComment(), 'coderabbit'],
    ['the comment of another bot', writtenComment({ isBot: true }), 'bot'],
    ['the comment of a stranger', writtenComment({ association: 'NONE' }), 'outsider'],
    [
      'the comment of a stranger who copies the marker of the factory',
      writtenComment({ association: 'NONE', body: finding }),
      'outsider',
    ],
  ])('recognises %s', (_label, value, writer) => {
    expect(PullRequestComment.parse(value).writer()).toBe(writer)
  })

  it.each([
    ['a person', writtenComment(), 'octocat'],
    ['a reviewer', writtenComment({ body: finding }), 'code-review'],
    ['the factory', writtenComment({ body: '[dev-workflow-v3] Hello.' }), 'dev-workflow-v3'],
    ['CodeRabbit', codeRabbitComment(), 'coderabbit'],
    ['a deleted account', writtenComment({ author: null }), 'a deleted account'],
  ])('shows who raised the comment of %s', (_label, value, raisedBy) => {
    expect(PullRequestComment.parse(value).raisedBy()).toBe(raisedBy)
  })

  it('takes the first line with words as its headline', () => {
    const comment = PullRequestComment.parse(
      writtenComment({ body: '[code-review]\n\nThe first line.\nThe second line.' }),
    )

    expect(comment.headline()).toBe('The first line.')
  })

  it('skips a hidden line in its headline', () => {
    const comment = PullRequestComment.parse(
      codeRabbitComment({ body: '<!-- hidden -->\n\n**Guard the empty list.**' }),
    )

    expect(comment.headline()).toBe('Guard the empty list.')
  })

  it.each([
    {
      where: 'below its badges',
      body: '**<picture><img src="https://icons.test/a.svg"></picture> Trivial** · **Quick win**\n\n**Return a `Map<string>` here.**\n\nIt is faster.',
      title: 'Return a `Map<string>` here.',
    },
    {
      where: 'in the HTML of a review',
      body: '#### Actionable comments posted: 1\n\n<li><div><strong>Call <code>padEnd</code> once.</strong></div>\n<div><code>a.ts</code> · <strong>Minor</strong></div>',
      title: 'Call `padEnd` once.',
    },
    {
      where: 'missing',
      body: '**<picture></picture> Trivial**\n\n#### Comments posted: [1](<https://review.test/a>)',
      title: 'Comments posted: 1',
    },
  ])('takes the title of a CodeRabbit comment when it is $where', ({ body, title }) => {
    expect(PullRequestComment.parse(codeRabbitComment({ body })).headline()).toBe(title)
  })

  it('shortens a long headline', () => {
    const comment = PullRequestComment.parse(writtenComment({ body: 'a'.repeat(200) }))

    expect(comment.headline()).toBe(`${'a'.repeat(160)}…`)
  })

  it('shows that a comment has no text', () => {
    expect(PullRequestComment.parse(writtenComment({ body: ' ' })).headline()).toBe('No text.')
  })

  it('returns the facts GitHub has about it', () => {
    const comment = PullRequestComment.parse(writtenComment())

    expect([comment.id(), comment.url(), comment.writtenAt(), comment.body()]).toStrictEqual([
      501,
      'https://github.test/pull/600#discussion_r501',
      '2026-01-01T10:00:00Z',
      'Please rename this.',
    ])
  })
})
