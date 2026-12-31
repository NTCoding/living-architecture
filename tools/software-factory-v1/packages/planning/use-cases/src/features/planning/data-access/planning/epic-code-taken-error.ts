/** @riviere-role data-access-error */
export class EpicCodeTakenError extends Error {
  constructor(code: string) {
    super(`Another epic already has the code '${code}'.`)
    this.name = 'EpicCodeTakenError'
  }
}
