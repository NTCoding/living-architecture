import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LoadingState } from './index'

describe('LoadingState', () => {
  it('shows what is loading beside the moving figure', () => {
    render(<LoadingState label="Loading the epics" />)

    expect(screen.getByText('Loading the epics')).toContainElement(
      screen.getByTestId('working-figure'),
    )
  })
})
