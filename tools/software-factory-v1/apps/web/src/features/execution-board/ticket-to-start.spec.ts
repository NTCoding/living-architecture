import { describe, expect, it } from 'vitest'
import { openTicket } from './__fixtures__/board-with'
import { originOf, readinessSignal, reasonToWait, runForTicket } from './ticket-to-start'

describe('readinessSignal', () => {
  it.each([
    { ticket: { readiness: 'ready', recommended: true }, label: 'Start this next', tone: 'cobalt' },
    { ticket: { readiness: 'ready', recommended: false }, label: 'Ready to start', tone: 'teal' },
    { ticket: { readiness: 'blocked' }, label: 'Blocked', tone: 'neutral' },
    { ticket: { readiness: 'taken' }, label: 'Taken', tone: 'neutral' },
  ] as const)('shows “$label” in $tone for $ticket', ({ ticket, label, tone }) => {
    expect(readinessSignal(openTicket(ticket))).toStrictEqual({ label, tone })
  })
})

describe('reasonToWait', () => {
  it.each([
    { ticket: { readiness: 'blocked', waitsFor: ['#511'] }, reason: 'Waits for #511.' },
    {
      ticket: { readiness: 'blocked', waitsFor: ['#511', '#512', '#513'] },
      reason: 'Waits for #511, #512 and #513.',
    },
    { ticket: { readiness: 'taken', takenBy: ['ana', 'bo'] }, reason: 'Taken by ana and bo.' },
  ] as const)('explains “$reason”', ({ ticket, reason }) => {
    expect(reasonToWait(openTicket(ticket))).toBe(reason)
  })

  it('gives no reason for a ticket that is ready', () => {
    expect(reasonToWait(openTicket({ readiness: 'ready' }))).toBeUndefined()
  })
})

describe('originOf', () => {
  const titles = new Map([['role-check-cache', 'Role Check Cache']])

  it.each([
    { ticket: { epicSlug: 'role-check-cache', kind: 'bug' }, origin: 'Role Check Cache' },
    { ticket: { kind: 'bug' }, origin: 'No epic, bug' },
    { ticket: {}, origin: 'No epic' },
  ])('shows “$origin” for a ticket with $ticket', ({ ticket, origin }) => {
    expect(originOf(openTicket(ticket), titles)).toBe(origin)
  })
})

describe('runForTicket', () => {
  it('asks the agents to implement the ticket, with a warning when it is blocked', () => {
    const ticket = openTicket({
      epicSlug: 'role-check-cache',
      readiness: 'blocked',
      waitsFor: ['#511'],
    })

    expect(runForTicket(ticket)).toStrictEqual({
      work: 'build-issue',
      number: 512,
      title: 'Store the result of a role check by hash',
      url: 'https://github.com/NTCoding/living-architecture/issues/512',
      epicSlug: 'role-check-cache',
      warning: 'Waits for #511.',
    })
  })
})
