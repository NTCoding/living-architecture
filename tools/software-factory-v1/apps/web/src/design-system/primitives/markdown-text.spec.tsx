import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MarkdownText } from './markdown-text'

function htmlOf(markdown: string): string {
  const { container } = render(<MarkdownText markdown={markdown} />)
  return container.querySelector('.cad-markdown')?.innerHTML ?? 'nothing rendered'
}

describe('MarkdownText', () => {
  it.each([
    { node: 'a heading', markdown: '## Plan', html: '<h2>Plan</h2>' },
    {
      node: 'a tight list',
      markdown: '1. Add **it**.\n2. Use `it`.',
      html: '<ol start="1"><li>Add <strong>it</strong>.</li><li>Use <code>it</code>.</li></ol>',
    },
    {
      node: 'a list that starts later',
      markdown: '3. Third',
      html: '<ol start="3"><li>Third</li></ol>',
    },
    {
      node: 'a nested list',
      markdown: '- One\n  - Two',
      html: '<ul><li>One<ul><li>Two</li></ul></li></ul>',
    },
    {
      node: 'a code block',
      markdown: '```ts\nconst a = 1\n```',
      html: '<pre><code>const a = 1\n</code></pre>',
    },
    { node: 'a wrapped line', markdown: 'one\ntwo', html: '<p>one two</p>' },
    { node: 'a line break and a rule', markdown: 'a  \nb\n\n---', html: '<p>a<br>b</p><hr>' },
    {
      node: 'a table',
      markdown: '| A |\n| - |\n| b |',
      html: '<table><thead><tr><th>A</th></tr></thead><tbody><tr><td>b</td></tr></tbody></table>',
    },
  ])('renders $node', ({ markdown, html }) => {
    expect(htmlOf(markdown)).toBe(html)
  })

  it('opens a link in a new tab', () => {
    render(<MarkdownText markdown="[Issue 512](https://github.com/512)" />)

    const link = screen.getByRole('link', { name: 'Issue 512' })
    expect(link).toHaveAttribute('href', 'https://github.com/512')
    expect(link).toHaveAttribute('target', '_blank')
  })

  it.each(['<img src=x onerror=alert(1)>', '[a](javascript:alert(1))'])(
    'shows %s as the text it is',
    (markdown) => {
      const { container } = render(<MarkdownText markdown={markdown} />)

      expect(container).toHaveTextContent(markdown)
    },
  )
})
