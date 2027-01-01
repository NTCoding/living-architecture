/**
 * A number with its word, such as "1 ticket" and "2 tickets".
 * @riviere-role ui-design-system-primitive
 */
export function counted(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString('en-GB')} ${count === 1 ? singular : plural}`
}
