import { describe, expect, it } from 'vitest'
import {
  FactoryHttpError,
  FactoryUnreachableError,
  isFailureFromFactory,
  readFailure,
  unwrap,
} from './factory-http-error'

describe('readFailure', () => {
  it('repeats the reason that the factory gave', async () => {
    const answer = Response.json(
      { error: { code: 'epic-exists', message: 'This title is taken.' } },
      { status: 409 },
    )

    await expect(readFailure(answer)).resolves.toMatchObject({
      status: 409,
      code: 'epic-exists',
      message: 'This title is taken.',
    })
  })

  it.each([
    { situation: 'is no JSON', body: '<html>proxy error</html>' },
    { situation: 'has no reason in it', body: '{"error": "broken"}' },
  ])('shows the number of the error when the answer $situation', async ({ body }) => {
    await expect(readFailure(new Response(body, { status: 502 }))).resolves.toMatchObject({
      status: 502,
      message: 'The factory gave no reason (error 502).',
    })
  })
})

describe('isFailureFromFactory', () => {
  it.each([
    {
      situation: 'the factory gave a reason',
      error: new FactoryHttpError(409, 'epic-exists', 'This title is taken.'),
      fromFactory: true,
    },
    {
      situation: 'the factory has stopped',
      error: new FactoryUnreachableError('fetch failed'),
      fromFactory: false,
    },
  ])('is $fromFactory when $situation', ({ error, fromFactory }) => {
    expect(isFailureFromFactory(error)).toBe(fromFactory)
  })

  it('is false when a proxy answers for a factory that has stopped', async () => {
    const failure = await readFailure(new Response('Bad gateway', { status: 502 }))

    expect(isFailureFromFactory(failure)).toBe(false)
  })
})

describe('FactoryUnreachableError', () => {
  it('tells the person how to start the factory again', () => {
    const error = new FactoryUnreachableError('fetch failed')

    expect(error).toMatchObject({
      name: 'FactoryUnreachableError',
      message: 'The factory has stopped. Start it again in the terminal.',
      cause: 'fetch failed',
    })
  })
})

describe('unwrap', () => {
  it('returns an answer that the page can read', () => {
    expect(unwrap({ success: true, data: 'epic-a' }, 'epic')).toBe('epic-a')
  })

  it('throws a FactoryHttpError with every problem in an answer that the page can’t read', () => {
    const unreadable = (): string =>
      unwrap<string>({ success: false, issues: ['slug: Required', 'title: Required'] }, 'epic')

    expect(unreadable).toThrow(FactoryHttpError)
    expect(unreadable).toThrow(
      'This page can’t read the answer of the factory (epic: slug: Required; title: Required).',
    )
  })
})
