export function firstSentenceOf(answer: string): string {
  const trimmed = answer.trim()
  const end = trimmed.search(/[.!?](\s|$)/u)
  return end === -1 ? trimmed : trimmed.slice(0, end + 1)
}

export function withoutTrailingPunctuation(sentence: string): string {
  return sentence.trim().replace(/[.!?]$/u, '')
}

export function asSentence(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`
}
