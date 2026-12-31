import { z } from 'zod'

const NUMBER_TEXT_SCHEMA = z
  .string()
  .trim()
  .regex(/^[1-9]\d*$/)
  .transform(Number)

/** @riviere-role domain-error */
export class InvalidIssueOrPullRequestNumber extends Error {
  constructor(value: string) {
    super(`The number of an issue or a pull request is a positive integer. Got ${value}.`)
    this.name = 'InvalidIssueOrPullRequestNumber'
  }
}

/**
 * The number of an issue or a pull request. GitHub counts them together, so no issue has the
 * number of a pull request.
 *
 * @riviere-role value-object
 */
export class IssueOrPullRequestNumber {
  declare private readonly brand: 'IssueOrPullRequestNumber'

  private constructor(private readonly number: number) {}

  static parse(value: string): IssueOrPullRequestNumber {
    const number = NUMBER_TEXT_SCHEMA.safeParse(value)
    if (!number.success) throw new InvalidIssueOrPullRequestNumber(value)
    return new IssueOrPullRequestNumber(number.data)
  }

  value(): number {
    return this.number
  }
}
