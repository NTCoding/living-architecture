import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AgentAnswerFields } from './agent-answer-fields'

describe('AgentAnswerFields', () => {
  it('shows each part of the answer with its label', () => {
    render(
      <AgentAnswerFields
        fields={[
          {
            key: 'summary',
            label: 'Summary',
            value: { kind: 'text', text: 'The **name** is clear.' },
          },
          { key: 'risks', label: 'Risks', value: { kind: 'nothing' } },
        ]}
      />,
    )

    expect(screen.getAllByRole('term').map((term) => term.textContent)).toStrictEqual([
      'Summary',
      'Risks',
    ])
    expect(screen.getAllByRole('definition').map((part) => part.textContent)).toStrictEqual([
      'The name is clear.',
      'None',
    ])
  })

  it('lists the findings of an answer, with a label for each part of a finding', () => {
    render(
      <AgentAnswerFields
        fields={[
          {
            key: 'findings',
            label: 'Findings',
            value: {
              kind: 'list',
              items: [
                {
                  kind: 'fields',
                  fields: [{ key: 'line', label: 'Line', value: { kind: 'text', text: '12' } }],
                },
                { kind: 'text', text: 'The test is missing.' },
              ],
            },
          },
        ]}
      />,
    )

    const findings = within(screen.getByRole('list')).getAllByRole('listitem')

    expect(findings.map((finding) => finding.textContent)).toStrictEqual([
      'Line12',
      'The test is missing.',
    ])
  })
})
