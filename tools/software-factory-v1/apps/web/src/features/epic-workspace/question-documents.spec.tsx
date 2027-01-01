import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { QuestionnairePanel } from './questionnaire-panel'

const DOCUMENTS = [
  { title: 'Option 1: One formatter', markdown: '## Components\n\nEach command has a formatter.' },
  { title: 'Option 2: One writer', markdown: 'The output file writes every list.' },
]

function renderQuestion(): void {
  render(
    <QuestionnairePanel
      busy={false}
      onSendAnswers={vi.fn(async () => undefined)}
      questionnaire={{
        stage: 'architecture',
        stageLabel: 'Architecture',
        needsAnotherRound: true,
        currentRound: {
          ordinal: 2,
          answeredAt: undefined,
          questions: [
            { id: 'which-design', round: 2, question: 'Which design?', documents: DOCUMENTS },
            { id: 'which-risk', round: 2, question: 'Which risk?' },
          ],
        },
      }}
    />,
  )
}

describe('QuestionDocuments', () => {
  it('shows a button for each document of a question', () => {
    renderQuestion()

    expect(
      DOCUMENTS.map((document) => screen.getByRole('button', { name: document.title })),
    ).toHaveLength(2)
  })

  it('shows nothing to read for a question without documents', () => {
    renderQuestion()

    expect(screen.getAllByText('Read before you answer:')).toHaveLength(1)
  })

  it('opens the whole text of a document', async () => {
    const user = userEvent.setup()
    renderQuestion()

    await user.click(screen.getByRole('button', { name: 'Option 1: One formatter' }))

    const dialog = screen.getByRole('dialog', { name: 'Option 1: One formatter' })
    expect(dialog).toHaveTextContent('Each command has a formatter.')
  })

  it('keeps a half-written answer while the person reads', async () => {
    const user = userEvent.setup()
    renderQuestion()
    await user.type(screen.getByRole('textbox', { name: 'Which design?' }), 'The first')

    await user.click(screen.getByRole('button', { name: 'Option 2: One writer' }))
    await user.click(screen.getByRole('button', { name: 'Close modal' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Which design?' })).toHaveValue('The first')
  })
})
