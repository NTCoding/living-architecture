import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CrystallisingSheet, type CrystallisingSheetProps } from './index'

const MESSAGE =
  'The agent is writing the draft. You can leave this page; the draft will be here when you come back.'
const TEXT_SIZE_PATTERN = /text-\[(?<pixels>\d+(?:\.\d+)?)px\]/g
const REDUCED_MOTION_MARKER = '@media (prefers-reduced-motion: reduce)'
const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')
const MOCKUP_CSS = readFileSync(resolve('src/design-system/tokens/working-cad-mockups.css'), 'utf8')

const SHEET: CrystallisingSheetProps = {
  heading: 'Technical Architecture',
  subLabel: 'Reading your answers',
  signalLabel: 'PREPARING',
  sectionTitles: ['Scope', 'Ownership and boundaries'],
  message: MESSAGE,
  busy: true,
}

const HOLDS_STILL_WHEN_NOT_BUSY = ".cad-wait-crystal-sheet[data-busy='false']"

function declaredTextSizes(container: HTMLElement): readonly number[] {
  return Array.from(container.querySelectorAll('[class]')).flatMap((element) =>
    Array.from(element.getAttribute('class')?.matchAll(TEXT_SIZE_PATTERN) ?? []).map((match) =>
      Number(match.groups?.['pixels']),
    ),
  )
}

describe('CrystallisingSheet', () => {
  it('renders document heading, mono sub-label, waiting message', () => {
    render(<CrystallisingSheet {...SHEET} />)

    expect(screen.getByRole('heading', { name: 'Technical Architecture' })).toBeInTheDocument()
    expect(screen.getByText('Reading your answers')).toBeInTheDocument()
    expect(screen.getByText(MESSAGE)).toBeInTheDocument()
  })

  it('sets the real section titles over the frosted skeleton lines', () => {
    const view = render(<CrystallisingSheet {...SHEET} />)

    expect(screen.getByRole('heading', { name: 'Scope' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ownership and boundaries' })).toBeInTheDocument()
    expect(view.container.querySelectorAll('.cad-wait-crystal-line')).toHaveLength(
      SHEET.sectionTitles.length * 3,
    )
  })

  it('is a polite, busy status region carrying its words as text', () => {
    render(<CrystallisingSheet {...SHEET} />)

    const region = screen.getByRole('status')
    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toHaveAttribute('aria-busy', 'true')
    expect(region).toHaveTextContent(MESSAGE)
  })

  it('hides the moving figure from assistive technology', () => {
    const view = render(<CrystallisingSheet {...SHEET} />)

    expect(view.container.querySelector('.cad-wait-liquid-lens')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
    expect(
      screen.getByRole('status').querySelectorAll('[aria-hidden="true"] .cad-wait-crystal-line'),
    ).toHaveLength(SHEET.sectionTitles.length * 3)
  })

  it('puts the stage phase in the capsule in the same word the strip uses', () => {
    render(<CrystallisingSheet {...SHEET} />)

    expect(screen.getByText('PREPARING')).toBeInTheDocument()
    expect(screen.queryByText('AI drafting')).not.toBeInTheDocument()
  })

  it('sets data-busy false updating aria-busy to false when busy is false', () => {
    const view = render(<CrystallisingSheet {...SHEET} busy={false} />)

    expect(view.container.querySelector('.cad-wait-crystal-sheet')).toHaveAttribute(
      'data-busy',
      'false',
    )
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'false')
    expect(TOKENS_CSS).toContain(HOLDS_STILL_WHEN_NOT_BUSY)
  })

  it('keeps an honest empty outline when no section is known yet', () => {
    const view = render(<CrystallisingSheet {...SHEET} sectionTitles={[]} />)

    expect(screen.getByRole('heading', { name: 'Technical Architecture' })).toBeInTheDocument()
    expect(screen.queryAllByRole('heading', { level: 4 })).toHaveLength(0)
    expect(view.container.querySelectorAll('.cad-wait-crystal-line')).toHaveLength(3)
  })

  it('keeps declared text sizes at or above 10.5px avoiding cad-ink-3', () => {
    const view = render(<CrystallisingSheet {...SHEET} />)

    expect(view.container.outerHTML).not.toContain('cad-ink-3')
    expect(Math.min(...declaredTextSizes(view.container))).toBeGreaterThanOrEqual(10.5)
  })

  it('defines caustic wave, capsule, lens selectors inside design-system tokens.css', () => {
    expect(TOKENS_CSS).toContain('@keyframes cad-wait-caustic-wave')
    expect(TOKENS_CSS).toContain('@keyframes cad-wait-liquid-lens')
    expect(TOKENS_CSS).toContain('.cad-wait-crystal-capsule')
    expect(TOKENS_CSS).toContain('.cad-wait-liquid-lens')
  })

  it('disables wave animation under prefers-reduced-motion in tokens.css', () => {
    const reducedMotion = TOKENS_CSS.slice(TOKENS_CSS.indexOf(REDUCED_MOTION_MARKER))

    expect(reducedMotion).toContain('.cad-wait-crystal-line::after')
  })

  it('disables lens animation under prefers-reduced-motion in tokens.css', () => {
    const reducedMotion = TOKENS_CSS.slice(TOKENS_CSS.indexOf(REDUCED_MOTION_MARKER))

    expect(reducedMotion).toContain('.cad-wait-liquid-lens')
  })

  it('leaves no crystallising keyframes behind in the mockup stylesheet', () => {
    expect(MOCKUP_CSS).not.toContain('@keyframes cad-wait-caustic-wave')
    expect(MOCKUP_CSS).not.toContain('@keyframes cad-wait-liquid-lens')
  })
})
