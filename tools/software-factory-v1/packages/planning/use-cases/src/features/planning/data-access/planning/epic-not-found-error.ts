/** @riviere-role data-access-error */
export class EpicNotFoundError extends Error {
  constructor(slug: string) {
    super(`Epic '${slug}' was not found.`)
    this.name = 'EpicNotFoundError'
  }
}
