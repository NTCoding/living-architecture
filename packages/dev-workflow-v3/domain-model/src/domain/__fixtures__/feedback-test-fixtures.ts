export function proposedResponse(overrides: Readonly<Record<string, unknown>> = {}): unknown {
  return {
    commentId: 501,
    raisedBy: 'code-review',
    place: 'src/order.ts:12',
    summary: 'A domain decision sits in the adapter.',
    action: 'fix',
    response: 'The rule moves to the value object.',
    scopeChange: null,
    ...overrides,
  }
}
