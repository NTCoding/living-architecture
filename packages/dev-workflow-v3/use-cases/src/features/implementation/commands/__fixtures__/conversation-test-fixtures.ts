type Overrides = Readonly<Record<string, unknown>>

export const reviewedCommit = '4d83240f6'

export function writtenComment(overrides: Overrides = {}): unknown {
  return {
    id: 4306,
    author: 'octocat',
    isBot: false,
    association: 'OWNER',
    writtenByThisAccount: false,
    body: 'Use the port.',
    url: 'https://github.test/pull/549#discussion_r4306',
    writtenAt: '2026-10-18T10:00:00Z',
    ...overrides,
  }
}

export function codeRabbitComment(overrides: Overrides = {}): unknown {
  return writtenComment({
    author: 'coderabbitai',
    isBot: true,
    association: 'NONE',
    ...overrides,
  })
}

export function reviewThread(overrides: Overrides = {}): unknown {
  return {
    id: 'PRRT_1',
    isResolved: false,
    isOutdated: false,
    path: 'src/order.ts',
    line: 3,
    comments: [writtenComment()],
    ...overrides,
  }
}

export function submittedReview(overrides: Overrides = {}): unknown {
  const { state = 'CHANGES_REQUESTED', commitSha = reviewedCommit, ...comment } = overrides
  return {
    state,
    commitSha,
    comment: writtenComment({
      id: 901,
      body: 'The whole approach needs a test.',
      url: 'https://github.test/pull/549#pullrequestreview-901',
      ...comment,
    }),
  }
}

export function codeRabbitReview(overrides: Overrides = {}): unknown {
  return submittedReview({
    id: 902,
    state: 'APPROVED',
    author: 'coderabbitai',
    isBot: true,
    association: 'NONE',
    body: '',
    url: 'https://github.test/pull/549#pullrequestreview-902',
    ...overrides,
  })
}

type Conversation = {
  readonly threads: readonly unknown[]
  readonly reviews: readonly unknown[]
  readonly comments: readonly unknown[]
}

export function conversation(overrides: Partial<Conversation> = {}): Conversation {
  return { threads: [], reviews: [codeRabbitReview()], comments: [], ...overrides }
}
