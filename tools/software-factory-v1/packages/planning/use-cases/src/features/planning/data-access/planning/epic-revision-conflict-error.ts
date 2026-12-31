/** @riviere-role data-access-error */
export class EpicRevisionConflictError extends Error {
  constructor(
    readonly expectedRevision: string,
    readonly actualRevision: string,
  ) {
    super(
      'This epic changed at the same moment, so the change was not applied. Nothing was lost, try it again.',
    )
    this.name = 'DocumentRevisionConflictError'
  }
}
