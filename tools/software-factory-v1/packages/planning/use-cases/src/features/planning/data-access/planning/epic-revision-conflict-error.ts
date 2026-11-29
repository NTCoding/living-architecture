/** @riviere-role data-access-error */
export class EpicRevisionConflictError extends Error {
  constructor(
    readonly expectedRevision: string,
    readonly actualRevision: string,
  ) {
    super(`Document revision conflict: expected '${expectedRevision}', actual '${actualRevision}'.`)
    this.name = 'DocumentRevisionConflictError'
  }
}
