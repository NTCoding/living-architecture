import type { RepositoryPaths } from './stage-draft-acceptance'

/** @riviere-role cli-error */
export class UnreadableQuestionDocument extends Error {
  constructor(document: unknown) {
    super(
      `A question comes with the document ${JSON.stringify(document)}, which can't be shown to the person. A document needs a "title" and the "path" of a Markdown file inside this repository. Write that file first or leave the document out.`,
    )
    this.name = 'UnreadableQuestionDocument'
  }
}

/**
 * The question with the text of its documents. The agent only writes the path of each document, and
 * the page shows the text, so the person never has to open a file to answer.
 * @riviere-role main
 */
export function questionWithDocumentTexts(
  question: Readonly<Record<string, unknown>>,
  repositoryPaths: RepositoryPaths,
): Readonly<Record<string, unknown>> {
  const documents = question['documents']
  if (!Array.isArray(documents)) {
    return question
  }
  return {
    ...question,
    documents: documents.map((document: unknown) => documentWithText(document, repositoryPaths)),
  }
}

function documentWithText(
  document: unknown,
  repositoryPaths: RepositoryPaths,
): { readonly title: string; readonly markdown: string } {
  if (!isRecord(document)) {
    throw new UnreadableQuestionDocument(document)
  }
  const { title, path } = document
  const markdown = typeof path === 'string' ? repositoryPaths.markdownAt(path) : undefined
  if (typeof title !== 'string' || title.trim() === '' || markdown === undefined) {
    throw new UnreadableQuestionDocument(document)
  }
  if (markdown.trim() === '') {
    throw new UnreadableQuestionDocument(document)
  }
  return { title, markdown }
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null
}
