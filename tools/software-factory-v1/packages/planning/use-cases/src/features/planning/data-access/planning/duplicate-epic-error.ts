/** @riviere-role data-access-error */
export class DuplicateEpicError extends Error {
  constructor(slug: string) {
    super(`Epic '${slug}' already exists.`)
    this.name = 'DuplicateEpicError'
  }
}
