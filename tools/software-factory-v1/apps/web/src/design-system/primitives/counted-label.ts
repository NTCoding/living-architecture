/**
 * A number with its noun, such as "1 ticket" and "2 tickets".
 * @riviere-role ui-design-system-primitive
 */
export function countedLabel(count: number, singular: string, plural: string): string {
  return `${String(count)} ${count === 1 ? singular : plural}`
}
