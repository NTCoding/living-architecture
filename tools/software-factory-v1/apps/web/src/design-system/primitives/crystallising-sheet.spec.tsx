import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CrystallisingSheet, type CrystallisingSheetProps } from './index'

const MESSAGE = 'The agent is writing the draft.'
const TEXT_SIZE_PATTERN = /text-\[(?<pixels>\d+(?:\.\d+)?)px\]/g
const REDUCED_MOTION_MARKER = '@media (prefers-reduced-motion: reduce)'
const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')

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
  it('shows the document title as its heading', () => {
    render(<CrystallisingSheet {...SHEET} />)

    expect(screen.getByRole('heading', { name: 'Technical Architecture' })).toBeInTheDocument()
  })

  it('says what the agent is doing in its sub-label', () => {
    render(<CrystallisingSheet {...SHEET} />)

    expect(screen.getByText('Reading your answers')).toBeInTheDocument()
  })

  it('names every section of the document in a heading', () => {
    render(<CrystallisingSheet {...SHEET} />)

    expect(screen.getByRole('heading', { name: 'Scope' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ownership and boundaries' })).toBeInTheDocument()
  })

  it('draws three frosted skeleton lines under each section title', () => {
    const view = render(<CrystallisingSheet {...SHEET} />)

    expect(view.container.querySelectorAll('.cad-wait-crystal-line')).toHaveLength(
      SHEET.sectionTitles.length * 3,
    )
  })

  it('shows the detail about the wait', () => {
    render(<CrystallisingSheet {...SHEET} detail="The agent was last here at 23:44." />)

    expect(screen.getByText('The agent was last here at 23:44.')).toBeInTheDocument()
  })

  it('announces the waiting message politely to assistive technology', () => {
    render(<CrystallisingSheet {...SHEET} />)

    const region = screen.getByRole('status')
    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toHaveTextContent(MESSAGE)
  })

  it('tells assistive technology it is busy while the agent works', () => {
    render(<CrystallisingSheet {...SHEET} />)

    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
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

  it('puts the PREPARING phase of the stage in the capsule', () => {
    render(<CrystallisingSheet {...SHEET} />)

    expect(screen.getByText('PREPARING')).toBeInTheDocument()
    expect(screen.queryByText('AI drafting')).not.toBeInTheDocument()
  })

  it('tells assistive technology it is not busy when busy is false', () => {
    render(<CrystallisingSheet {...SHEET} busy={false} />)

    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'false')
  })

  it('matches the selector that holds the sheet still when busy is false', () => {
    const view = render(<CrystallisingSheet {...SHEET} busy={false} />)

    expect(view.container.querySelector('.cad-wait-crystal-sheet')).toHaveAttribute(
      'data-busy',
      'false',
    )
    expect(TOKENS_CSS).toContain(HOLDS_STILL_WHEN_NOT_BUSY)
  })

  it('names no section when no section is known yet', () => {
    render(<CrystallisingSheet {...SHEET} sectionTitles={[]} />)

    expect(screen.getByRole('heading', { name: 'Technical Architecture' })).toBeInTheDocument()
    expect(screen.queryAllByRole('heading', { level: 4 })).toHaveLength(0)
  })

  it('draws three frosted skeleton lines when no section is known yet', () => {
    const view = render(<CrystallisingSheet {...SHEET} sectionTitles={[]} />)

    expect(view.container.querySelectorAll('.cad-wait-crystal-line')).toHaveLength(3)
  })

  it('sets no text smaller than 10.5px', () => {
    const view = render(<CrystallisingSheet {...SHEET} />)

    expect(Math.min(...declaredTextSizes(view.container))).toBeGreaterThanOrEqual(10.5)
  })

  it('sets no text in the faint cad-ink-3 colour', () => {
    const view = render(<CrystallisingSheet {...SHEET} />)

    expect(view.container.outerHTML).not.toContain('cad-ink-3')
  })

  it('takes the caustic wave animation from tokens.css', () => {
    expect(TOKENS_CSS).toContain('@keyframes cad-wait-caustic-wave')
  })

  it('takes the capsule style from tokens.css', () => {
    expect(TOKENS_CSS).toContain('.cad-wait-crystal-capsule')
  })

  it('takes the liquid lens animation from tokens.css', () => {
    expect(TOKENS_CSS).toContain('@keyframes cad-wait-liquid-lens')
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
})
