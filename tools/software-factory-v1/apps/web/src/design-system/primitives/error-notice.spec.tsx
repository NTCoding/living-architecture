import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ErrorNotice } from './index'

describe('ErrorNotice', () => {
  it('announces its title and message as an alert', () => {
    render(<ErrorNotice title="Offline" message="Check network" />)

    expect(screen.getByRole('alert')).toHaveTextContent('OfflineCheck network')
  })
})
