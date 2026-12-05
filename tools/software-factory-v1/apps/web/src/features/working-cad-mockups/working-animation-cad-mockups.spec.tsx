import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { WorkingAnimationCadMockupsPage } from './working-animation-cad-mockups-page'

const EXPECTED_OPTIONS = [
  { ordinal: '01', name: 'Blueprint Laser Scanner', surface: 'blueprint-scanner' },
  { ordinal: '02', name: 'Isometric CAD Synthesis Chamber', surface: 'isometric-blueprint' },
  { ordinal: '03', name: 'Liquid Glass Crystallisation', surface: 'liquid-crystallise' },
  { ordinal: '04', name: 'Precision CAD Vernier & Signal Bus', surface: 'vernier-pipeline' },
  { ordinal: '05', name: 'Floating Optical Compass', surface: 'spatial-compass' },
]

const TEXT_SIZE_PATTERN = /text-\[(?<pixels>\d+(?:\.\d+)?)px\]/g

function declaredTextSizes(panel: HTMLElement): readonly number[] {
  return Array.from(panel.querySelectorAll('[class]')).flatMap((element) =>
    Array.from(element.getAttribute('class')?.matchAll(TEXT_SIZE_PATTERN) ?? []).map((match) =>
      Number(match.groups?.['pixels']),
    ),
  )
}

function optionPanel(ordinal: string, name: string): HTMLElement {
  return screen.getByRole('article', { name: `Option ${ordinal} ${name}` })
}

function facetValues(
  panel: HTMLElement,
  facet: 'motion' | 'continuity' | 'surface',
): readonly string[] {
  return Array.from(panel.querySelectorAll(`[data-working-facet="${facet}"]`)).map((element) =>
    String(element.textContent),
  )
}

describe('WorkingAnimationCadMockupsPage', () => {
  it('shows five numbered Problem Definition working options', () => {
    render(<WorkingAnimationCadMockupsPage />)

    expect(
      screen.getByRole('region', { name: 'Problem definition working animation mockups' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article', { name: /^Option \d\d / })).toHaveLength(
      EXPECTED_OPTIONS.length,
    )
  })

  it('frames every option inside Stage 1 Problem Definition with its working surface', () => {
    render(<WorkingAnimationCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(within(panel).getByRole('heading', { name: option.name })).toBeInTheDocument()
      expect(panel.querySelector(`[data-working-surface="${option.surface}"]`)).not.toBeNull()
      expect(within(panel).getByText('STAGE 1 OF 8 · PROBLEM DEFINITION · PREPARING')).toBeInTheDocument()
    }
  })

  it('replays the questionnaire submit flow into the waiting state on every option', async () => {
    render(<WorkingAnimationCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      await userEvent.click(within(panel).getByRole('button', { name: 'Replay submit' }))

      expect(within(panel).getByText('4 questions · 4 answered · ready to send')).toBeInTheDocument()
      expect(panel.querySelector(`[data-working-surface="${option.surface}"]`)).toBeNull()

      await userEvent.click(within(panel).getByRole('button', { name: 'Send the answers' }))

      expect(panel.querySelector(`[data-working-surface="${option.surface}"]`)).not.toBeNull()
    }
  })

  it('expands the submitted Round 1 answers tray in the Isometric CAD Synthesis Chamber', async () => {
    render(<WorkingAnimationCadMockupsPage />)

    const panel = optionPanel('02', 'Isometric CAD Synthesis Chamber')
    const trayButton = within(panel).getByRole('button', { name: /Round 1 · 4 answers sent/i })

    expect(trayButton).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(trayButton)

    expect(trayButton).toHaveAttribute('aria-expanded', 'true')
    expect(within(panel).getByText('Who has the problem?')).toBeInTheDocument()
  })

  it('assigns five distinct animation motions across options', () => {
    render(<WorkingAnimationCadMockupsPage />)

    const motions = EXPECTED_OPTIONS.flatMap((option) =>
      facetValues(optionPanel(option.ordinal, option.name), 'motion'),
    )

    expect(new Set(motions).size).toBe(EXPECTED_OPTIONS.length)
  })

  it('assigns five distinct animation continuities across options', () => {
    render(<WorkingAnimationCadMockupsPage />)

    const continuities = EXPECTED_OPTIONS.flatMap((option) =>
      facetValues(optionPanel(option.ordinal, option.name), 'continuity'),
    )

    expect(new Set(continuities).size).toBe(EXPECTED_OPTIONS.length)
  })

  it('assigns five distinct surface treatments across options', () => {
    render(<WorkingAnimationCadMockupsPage />)

    const surfaces = EXPECTED_OPTIONS.flatMap((option) =>
      facetValues(optionPanel(option.ordinal, option.name), 'surface'),
    )

    expect(new Set(surfaces).size).toBe(EXPECTED_OPTIONS.length)
  })

  it('keeps declared font sizes above 10.5px avoiding cad-ink-3 across options', () => {
    render(<WorkingAnimationCadMockupsPage />)

    for (const option of EXPECTED_OPTIONS) {
      const panel = optionPanel(option.ordinal, option.name)

      expect(panel.outerHTML).not.toContain('cad-ink-3')
      expect(Math.min(...declaredTextSizes(panel))).toBeGreaterThanOrEqual(10.5)
    }
  })
})
