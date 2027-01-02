// A quote is shortened so that it stops where a phrase can stop. A clause that a conjunction opens
// and the cut ends inside says less than the clause before it, and a phrase that ends on a word that
// cannot end one has stopped short of itself, so neither is where a shortened quote stops.
const TRAILING_CONJUNCTIONS = new Set(['and', 'but', 'or', 'so', 'because'])
const WORDS_THAT_CANNOT_END_A_PHRASE = new Set([
  'the',
  'a',
  'an',
  'this',
  'that',
  'these',
  'those',
  'my',
  'your',
  'our',
  'their',
  'its',
  'any',
  'some',
  'every',
  'each',
  'no',
  'all',
  'both',
  'many',
  'much',
  'more',
  'most',
  'few',
  'such',
  'and',
  'but',
  'or',
  'so',
  'because',
  'if',
  'then',
  'than',
  'as',
  'which',
  'who',
  'whom',
  'whose',
  'when',
  'where',
  'while',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'will',
  'would',
  'can',
  'could',
  'should',
  'must',
  'may',
  'might',
  'shall',
])
// A clause is only worth dropping when what is left of the quote still carries most of it.
const SHARE_KEPT_WHEN_CLAUSE_IS_DROPPED = 0.5
const SEPARATORS = ' ,;:—–'

/** The end of the last whole word that fits, so a shortened quote never stops in the middle of one. */
function wordBoundaryAt(sentence: string, limit: number): number {
  const boundaryBefore = sentence.lastIndexOf(' ', limit)
  if (boundaryBefore !== -1) {
    return boundaryBefore
  }
  const boundaryAfter = sentence.indexOf(' ', limit)
  return boundaryAfter === -1 ? sentence.length : boundaryAfter
}

function bareWord(word: string): string {
  return word.replaceAll(/[^a-z']/giu, '').toLowerCase()
}

function endsAPhrase(word: string): boolean {
  return !WORDS_THAT_CANNOT_END_A_PHRASE.has(bareWord(word))
}

/** The words up to the last one that can end a phrase, so the quote does not stop short of itself. */
function withoutWordThatCannotEndAPhrase(phrase: string): string {
  const words = phrase.split(' ')
  return words.slice(0, words.findLastIndex(endsAPhrase) + 1).join(' ')
}

function withoutUnfinishedClause(cut: string): string {
  const words = cut.split(' ')
  const clauseStart = words.findLastIndex((word) => TRAILING_CONJUNCTIONS.has(bareWord(word)))
  if (clauseStart === -1) {
    return cut
  }
  const kept = words.slice(0, clauseStart).join(' ')
  return kept.length < cut.length * SHARE_KEPT_WHEN_CLAUSE_IS_DROPPED ? cut : kept
}

function withoutTrailingSeparators(phrase: string): string {
  const characters = [...phrase]
  const lastKept = characters.findLastIndex((character) => !SEPARATORS.includes(character))
  return characters.slice(0, lastKept + 1).join('')
}

/**
 * The quote of a sentence, shortened where a phrase can stop and never in the middle of a
 * word. A quote is the person's own words, so it is shortened rather than rewritten.
 */
export function shortenedQuote(sentence: string, limit: number): string {
  if (sentence.length <= limit) {
    return sentence
  }
  const cut = sentence.slice(0, wordBoundaryAt(sentence, limit))
  const finished = withoutWordThatCannotEndAPhrase(withoutUnfinishedClause(cut))
  return `${withoutTrailingSeparators(finished)}…`
}
