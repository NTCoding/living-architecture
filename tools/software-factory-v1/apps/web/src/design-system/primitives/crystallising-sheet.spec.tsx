import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CrystallisingSheet, type CrystallisingSheetProps } from './index'

const MESSAGE = 'The agent is writing the draft'
const REDUCED_MOTION_MARKER = '@media (prefers-reduced-motion: reduce)'
const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')

const SHEET: CrystallisingSheetProps = {
  heading: 'Technical architecture',
  sectionTitles: ['Scope', 'Ownership and boundaries'],
  message: MESSAGE,
}

describe('CrystallisingSheet', () => {
  it('shows the title of the document and its sections as headings', () => {
    render(<CrystallisingSheet {...SHEET} />)

    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toStrictEqual([
      'Technical architecture',
      'Scope',
      'Ownership and boundaries',
    ])
  })

  it('draws three lines under each section title', () => {
    const view = render(<CrystallisingSheet {...SHEET} />)

    expect(view.container.querySelectorAll('.cad-wait-crystal-line')).toHaveLength(6)
  })

  it('draws three lines when no section is known yet', () => {
    const view = render(<CrystallisingSheet {...SHEET} sectionTitles={[]} />)

    expect(view.container.querySelectorAll('.cad-wait-crystal-line')).toHaveLength(3)
  })

  it('shows the detail about the wait', () => {
    render(<CrystallisingSheet {...SHEET} detail="The agent was last here at 23:44." />)

    expect(screen.getByText('The agent was last here at 23:44.')).toBeInTheDocument()
  })

  it('tells assistive technology politely what it waits for', () => {
    render(<CrystallisingSheet {...SHEET} />)

    const region = screen.getByRole('status')
    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toHaveAttribute('aria-busy', 'true')
    expect(region).toHaveTextContent(MESSAGE)
  })

  it('hides the moving figures from assistive technology', () => {
    const view = render(<CrystallisingSheet {...SHEET} />)

    expect(view.container.querySelector('.cad-wait-liquid-lens')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
    expect(
      view.container.querySelectorAll('[aria-hidden="true"] .cad-wait-crystal-line'),
    ).toHaveLength(6)
  })

  it('holds still when reduced motion is on', () => {
    const reducedMotion = TOKENS_CSS.slice(TOKENS_CSS.indexOf(REDUCED_MOTION_MARKER))

    expect(reducedMotion).toContain('.cad-wait-crystal-line::after')
    expect(reducedMotion).toContain('.cad-wait-liquid-lens')
  })
})
