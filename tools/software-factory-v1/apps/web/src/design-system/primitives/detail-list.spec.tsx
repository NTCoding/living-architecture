import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DetailList } from './index'

describe('DetailList', () => {
  it('shows every value with its label', () => {
    render(
      <DetailList
        items={[
          { label: 'Ticket', value: '#411' },
          { label: 'Time', value: '12m 20s' },
        ]}
      />,
    )

    expect(screen.getAllByRole('term').map((term) => term.textContent)).toStrictEqual([
      'Ticket',
      'Time',
    ])
    expect(screen.getAllByRole('definition').map((value) => value.textContent)).toStrictEqual([
      '#411',
      '12m 20s',
    ])
  })
})
