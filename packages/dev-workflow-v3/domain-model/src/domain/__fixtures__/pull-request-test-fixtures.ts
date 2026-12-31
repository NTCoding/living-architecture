type Overrides = Readonly<Record<string, unknown>>

export function writtenComment(overrides: Overrides = {}): unknown {
  return {
    id: 501,
    author: 'octocat',
    isBot: false,
    association: 'OWNER',
    writtenByThisAccount: false,
    body: 'Please rename this.',
    url: 'https://github.test/pull/600#discussion_r501',
    writtenAt: '2026-01-01T10:00:00Z',
    ...overrides,
  }
}

export function codeRabbitComment(overrides: Overrides = {}): unknown {
  return writtenComment({
    author: 'coderabbitai',
    isBot: true,
    association: 'NONE',
    body: 'Guard the empty list.',
    ...overrides,
  })
}

export function reviewThread(overrides: Overrides = {}): unknown {
  return {
    id: 'PRRT_1',
    isResolved: false,
    isOutdated: false,
    path: 'src/order.ts',
    line: 12,
    comments: [writtenComment()],
    ...overrides,
  }
}

export function submittedReview(overrides: Overrides = {}): unknown {
  const { state = 'CHANGES_REQUESTED', commitSha = 'sha-1', ...comment } = overrides
  return {
    state,
    commitSha,
    comment: writtenComment({
      id: 901,
      body: 'The whole approach needs a test.',
      url: 'https://github.test/pull/600#pullrequestreview-901',
      ...comment,
    }),
  }
}
