import { describe, expect, it } from 'vitest'
import { counted } from './index'

describe('counted', () => {
  it.each([
    [0, '0 tickets'],
    [1, '1 ticket'],
    [2, '2 tickets'],
    [1200, '1,200 tickets'],
  ])('writes %i with its word', (count, text) => {
    expect(counted(count, 'ticket')).toBe(text)
  })

  it('takes the plural of a word that has its own', () => {
    expect(counted(3, 'reply', 'replies')).toBe('3 replies')
  })
})
