import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { InlineCode } from './index'

describe('InlineCode', () => {
  it('draws the text between backticks as code', () => {
    render(<InlineCode text="Move `run` and `build` out" />)

    expect(screen.getAllByText(/run|build/).map((code) => code.tagName)).toStrictEqual([
      'CODE',
      'CODE',
    ])
  })

  it('leaves no backtick on the page', () => {
    const view = render(<InlineCode text="Move `run` and `build` out" />)

    expect(view.container).toHaveTextContent('Move run and build out')
  })
})
