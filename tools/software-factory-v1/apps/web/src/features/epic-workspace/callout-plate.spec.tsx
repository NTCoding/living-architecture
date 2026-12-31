import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CalloutPlateFrame } from './callout-plate'

function renderPlate(active: boolean, resolved: boolean): SVGPolylineElement | null {
  const view = render(
    <CalloutPlateFrame surface="thread" testId="callout-plate" active={active} resolved={resolved}>
      <span>A thread</span>
    </CalloutPlateFrame>,
  )
  return view.container.querySelector('polyline')
}

describe('CalloutPlateFrame', () => {
  it('lights the halo of an active plate', () => {
    renderPlate(true, false)

    const plate = screen.getByTestId('callout-plate')
    expect(plate).toHaveClass('cad-callout-halo-active')
    expect(plate).toHaveAttribute('data-comment-active', 'true')
  })

  it('draws the leader of an active plate in blue', () => {
    expect(renderPlate(true, false)).toHaveAttribute('stroke', 'var(--cad-blue)')
  })

  it('recesses the halo of a resolved plate', () => {
    renderPlate(false, true)

    const plate = screen.getByTestId('callout-plate')
    expect(plate).toHaveClass('cad-callout-halo-recessed')
    expect(plate).not.toHaveClass('cad-callout-halo-active')
  })

  it('draws the leader of a resolved plate in the third ink', () => {
    expect(renderPlate(false, true)).toHaveAttribute('stroke', 'var(--cad-ink-3)')
  })

  it('leaves the halo unlit on a plate that is neither active nor resolved', () => {
    renderPlate(false, false)

    const plate = screen.getByTestId('callout-plate')
    expect(plate).toHaveClass('cad-callout-halo')
    expect(plate).not.toHaveClass('cad-callout-halo-active')
    expect(plate).not.toHaveClass('cad-callout-halo-recessed')
  })

  it('draws the leader of a plate that is neither active nor resolved in the second ink', () => {
    expect(renderPlate(false, false)).toHaveAttribute('stroke', 'var(--cad-ink-2)')
  })

  it('plays the arrival animation on a new plate', () => {
    renderPlate(false, false)

    expect(screen.getByTestId('callout-plate')).toHaveClass('cad-callout-arrive')
  })
})
