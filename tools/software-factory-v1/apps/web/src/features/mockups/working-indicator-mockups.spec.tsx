import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { WorkingIndicatorMockupsPage } from './working-indicator-mockups-page'

const EXPECTED_OPTIONS = [
  { ordinal: '01', name: 'Orbit' },
  { ordinal: '02', name: 'Lathe' },
  { ordinal: '03', name: 'Conveyor' },
  { ordinal: '04', name: 'Mercury' },
  { ordinal: '05', name: 'Plotter' },
  { ordinal: '06', name: 'Cube' },
  { ordinal: '07', name: 'Scan' },
  { ordinal: '08', name: 'Gear Train' },
]

const EXPECTED_FIGURES = [
  { className: 'cad-work-orbit-dot', count: 3 },
  { className: 'cad-work-lathe-head', count: 1 },
  { className: 'cad-work-conveyor-part', count: 3 },
  { className: 'cad-work-mercury', count: 1 },
  { className: 'cad-work-plotter-line', count: 2 },
  { className: 'cad-work-cube-face', count: 3 },
  { className: 'cad-work-scan-head', count: 1 },
  { className: 'cad-work-gear-large', count: 1 },
]

describe('working indicator mockups', () => {
  it('shows eight numbered options side by side', () => {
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

  it('renders a different animated figure in every option', () => {
    const view = render(<WorkingIndicatorMockupsPage />)

    for (const figure of EXPECTED_FIGURES) {
      const found = view.container.querySelectorAll(`.${figure.className}`)

      expect(found).toHaveLength(figure.count)
    }
  })
})
