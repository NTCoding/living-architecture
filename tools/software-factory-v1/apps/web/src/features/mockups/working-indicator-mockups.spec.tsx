import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { WorkingIndicatorMockupsPage } from './working-indicator-mockups-page'

const EXPECTED_OPTIONS = [
  { ordinal: '01', name: 'Orbit', reviewState: 'NEEDS WORK' },
  { ordinal: '02', name: 'Conveyor', reviewState: 'NEEDS WORK' },
  { ordinal: '03', name: 'Plotter', reviewState: 'WORTH KEEPING' },
  { ordinal: '04', name: 'Cube', reviewState: 'CHOSEN' },
  { ordinal: '05', name: 'Scan', reviewState: 'WORTH KEEPING' },
  { ordinal: '06', name: 'Gear Train', reviewState: 'NEEDS WORK' },
]

const EXPECTED_FIGURES = [
  { className: 'cad-work-orbit-dot', count: 3 },
  { className: 'cad-work-conveyor-part', count: 3 },
  { className: 'cad-work-plotter-line', count: 2 },
  { className: 'cad-work-cube-face', count: 3 },
  { className: 'cad-work-scan-head', count: 1 },
  { className: 'cad-work-gear-large', count: 1 },
]

describe('working indicator mockups', () => {
  it('shows six numbered options side by side', () => {
    render(<WorkingIndicatorMockupsPage />)

    expect(screen.getByRole('region', { name: 'Working indicator mockups' })).toBeInTheDocument()

    for (const option of EXPECTED_OPTIONS) {
      const panel = screen.getByRole('article', {
        name: `Option ${option.ordinal} ${option.name}`,
      })

      expect(within(panel).getByText(option.ordinal)).toBeInTheDocument()
      expect(within(panel).getByRole('heading', { name: option.name })).toBeInTheDocument()
      expect(within(panel).getByText('Writing the draft')).toBeInTheDocument()
    }
  })

  it('labels every option with the verdict from the design review', () => {
    render(<WorkingIndicatorMockupsPage />)

    const verdicts = EXPECTED_OPTIONS.map((option) => {
      const panel = screen.getByRole('article', {
        name: `Option ${option.ordinal} ${option.name}`,
      })

      return within(panel).getByText(option.reviewState).textContent
    })

    expect(verdicts).toStrictEqual([
      'NEEDS WORK',
      'NEEDS WORK',
      'WORTH KEEPING',
      'CHOSEN',
      'WORTH KEEPING',
      'NEEDS WORK',
    ])
  })

  it('renders a different animated figure in every option', () => {
    const view = render(<WorkingIndicatorMockupsPage />)

    for (const figure of EXPECTED_FIGURES) {
      const found = view.container.querySelectorAll(`.${figure.className}`)

      expect(found).toHaveLength(figure.count)
    }
  })
})
