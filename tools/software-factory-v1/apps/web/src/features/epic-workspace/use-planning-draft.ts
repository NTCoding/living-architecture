import type { PlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import type { JSONContent } from '@tiptap/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { extractCrownDocumentText, serializeCrownDocumentText } from './document-crown-text'
import { loadPlanningMarkdown, type LoadedPlanningMarkdown } from './planning-markdown'

/**
 * @riviere-role ui-state-hook
 * Saves a draft that was written against a revision, and answers with the revision it became. A
 * draft that was refused has no revision.
 */
export type SavePlanningDraft = (
  markdown: string,
  expectedRevision: string,
) => Promise<string | undefined>

/** @riviere-role ui-state-hook */
export interface OpenedPlanningDocument {
  readonly markdown: string
  readonly revision: string
  readonly headingTitle: string | undefined
  readonly bodyMarkdown: string
  readonly body: LoadedPlanningMarkdown
}

/** @riviere-role ui-state-hook */
export interface PlanningDraft {
  readonly opened: OpenedPlanningDocument
  readonly markdown: string
  /** The saved revision that the page shows. */
  readonly revision: string
  readonly edit: (content: JSONContent) => boolean
  readonly save: () => Promise<boolean>
  readonly discard: () => void
}

function openPlanningDocument(markdown: string, revision: string): OpenedPlanningDocument {
  const { extractedHeadingTitle, bodyMarkdown } = extractCrownDocumentText(markdown, '')
  return {
    markdown,
    revision,
    headingTitle: extractedHeadingTitle,
    bodyMarkdown,
    body: loadPlanningMarkdown(bodyMarkdown),
  }
}

function writeDraft(base: OpenedPlanningDocument, content: JSONContent): string {
  const body = base.body.write(content)
  return body === base.bodyMarkdown
    ? base.markdown
    : serializeCrownDocumentText(body, base.headingTitle)
}

/**
 * @riviere-role ui-state-hook
 * Holds what the person wrote until it is saved. Saves run one at a time, each against the
 * revision the one before it produced. A newer document from somewhere else replaces the page only
 * when the person has nothing unsaved, so it never takes their words away.
 */
export function usePlanningDraft(
  document: PlanningDocumentSnapshot,
  savePlanningDraft: SavePlanningDraft,
): PlanningDraft {
  const [opened, setOpened] = useState(() =>
    openPlanningDocument(document.markdown, document.revision),
  )
  const [markdown, setMarkdown] = useState(document.markdown)
  const [shownRevision, setShownRevision] = useState(document.revision)
  const baseRef = useRef(opened)
  const markdownRef = useRef(document.markdown)
  const refusedRef = useRef(false)
  const lastSaveRef = useRef<Promise<boolean>>(Promise.resolve(true))
  const savePlanningDraftRef = useRef(savePlanningDraft)
  savePlanningDraftRef.current = savePlanningDraft

  const open = useCallback((latest: PlanningDocumentSnapshot): void => {
    const next = openPlanningDocument(latest.markdown, latest.revision)
    baseRef.current = next
    markdownRef.current = latest.markdown
    refusedRef.current = false
    setMarkdown(latest.markdown)
    setShownRevision(latest.revision)
    setOpened(next)
  }, [])

  const saveLatest = useCallback(async (): Promise<boolean> => {
    const submitted = markdownRef.current
    if (submitted === baseRef.current.markdown) {
      return true
    }
    const revision = await savePlanningDraftRef.current(submitted, baseRef.current.revision)
    refusedRef.current = revision === undefined
    if (revision === undefined) {
      return false
    }
    baseRef.current = openPlanningDocument(submitted, revision)
    setShownRevision(revision)
    return true
  }, [])

  const save = useCallback((): Promise<boolean> => {
    lastSaveRef.current = lastSaveRef.current.then(saveLatest)
    return lastSaveRef.current
  }, [saveLatest])

  const edit = useCallback((content: JSONContent): boolean => {
    markdownRef.current = writeDraft(baseRef.current, content)
    setMarkdown(markdownRef.current)
    return markdownRef.current !== baseRef.current.markdown
  }, [])

  useEffect(() => {
    const hasUnsavedWords = markdownRef.current !== baseRef.current.markdown
    if (!hasUnsavedWords && document.revision !== baseRef.current.revision) {
      open(document)
    }
  }, [document, open])

  useEffect(
    () => () => {
      if (!refusedRef.current) {
        void save()
      }
    },
    [save],
  )

  return {
    opened,
    markdown,
    revision: shownRevision,
    edit,
    save,
    discard: () => {
      open(document)
    },
  }
}
