import type {
  TextPassageAnchor,
  ThreadAnchorState,
} from '@software-factory/planning-published-language'

const LINK_TARGET = /\]\([^()]*\)/gu
const ORDERED_LIST_MARKER = /^[ \t]*\d+[.)]/gmu
const NEITHER_LETTER_NOR_DIGIT = /[^\p{L}\p{N}]+/gu

function lettersAndDigitsOf(text: string): string {
  return text.replaceAll(NEITHER_LETTER_NOR_DIGIT, '')
}

function shownLettersAndDigitsOf(markdown: string): string {
  return lettersAndDigitsOf(
    markdown.replaceAll(LINK_TARGET, ']').replaceAll(ORDERED_LIST_MARKER, ''),
  )
}

function timesIn(text: string, passage: string): number {
  return passage === '' ? 0 : text.split(passage).length - 1
}

/**
 * The passage a comment thread was written on. The page quotes a passage as it is shown, so the
 * quote has no markdown syntax and is compared with the document by its letters and digits.
 * @riviere-role value-object
 */
export class PassageAnchor {
  declare private readonly brand: 'PassageAnchor'

  private constructor(private readonly quote: string) {}

  static fromSnapshot(snapshot: TextPassageAnchor): PassageAnchor {
    return new PassageAnchor(snapshot.quote)
  }

  stateIn(markdown: string): ThreadAnchorState {
    if (markdown.includes(this.quote)) {
      return 'attached'
    }
    const quoted = lettersAndDigitsOf(this.quote)
    return timesIn(shownLettersAndDigitsOf(markdown), quoted) > 0 ? 'attached' : 'detached'
  }

  /** Whether the document has the passage in one place only, so that it's clear which one is meant. */
  isInOnePlaceOf(markdown: string): boolean {
    const quoted = lettersAndDigitsOf(this.quote)
    return (
      timesIn(markdown, this.quote) === 1 ||
      timesIn(shownLettersAndDigitsOf(markdown), quoted) === 1
    )
  }
}
