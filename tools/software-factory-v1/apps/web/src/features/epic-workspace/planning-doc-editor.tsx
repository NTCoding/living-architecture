import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { EditorContent, Extension, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { Button, ErrorNotice } from '../../design-system/primitives'
import { copyDraftToClipboard } from './clipboard'
import { htmlToMarkdown, markdownToHtml } from './markdown-codec'
import { readPassageTops } from './passage-alignment'

type TipTapEditor = NonNullable<ReturnType<typeof useEditor>>

/** @riviere-role ui-component */
export type DocumentSaveState = 'saved' | 'dirty' | 'saving' | 'conflict'

/** @riviere-role ui-component */
export interface PlanningDocEditorProps {
  readonly document: PlanningDocumentSnapshot
  readonly inlineThreads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly selectedThreadId: string | undefined
  readonly saveState: DocumentSaveState
  readonly conflictMessage: string | undefined
  readonly expanded: boolean
  readonly notifyRequest: number
  readonly onPassageTopsChange: (tops: Readonly<Record<string, number>>) => void
  readonly onMarkDirty: () => void
  readonly onSaveMarkdown: (markdown: string, expectedRevision: string) => Promise<void>
  readonly onReloadLatest: () => Promise<void>
  readonly onStartCommentThread: (anchor: TextPassageAnchor) => void
  readonly onSelectThread: (threadId: string) => void
  readonly onAcknowledgeEdit: (noticeId: string) => Promise<void>
}

interface HighlightConfig {
  readonly threads: readonly CommentThreadSnapshot[]
  readonly selectedThreadId: string | undefined
}

/** @riviere-role ui-component */
export interface PassageCommentTarget {
  readonly anchor: TextPassageAnchor
  readonly to: number
}

interface PassageCommentChip {
  readonly anchor: TextPassageAnchor
  readonly top: number
  readonly left: number
}

const HIGHLIGHT_PLUGIN_KEY = new PluginKey('cadInlineThreadHighlights')

function createInlineHighlightExtension(configRef: { current: HighlightConfig }): Extension {
  return Extension.create({
    name: 'cadInlineThreadHighlights',
    addProseMirrorPlugins() {
      return [
        new Plugin({
          key: HIGHLIGHT_PLUGIN_KEY,
          props: {
            decorations(state) {
              const { threads, selectedThreadId } = configRef.current
              if (threads.length === 0) {
                return DecorationSet.empty
              }
              const decorations: Decoration[] = []
              state.doc.descendants((node, pos) => {
                if (!node.isText || !node.text) {
                  return
                }
                const text = node.text
                for (const thread of threads) {
                  const matchIndex = text.indexOf(thread.anchor.quote)
                  if (matchIndex === -1) {
                    continue
                  }
                  const from = pos + matchIndex
                  const to = from + thread.anchor.quote.length
                  const isActive = thread.id === selectedThreadId
                  const className = isActive
                    ? 'cad-inline-thread-highlight cad-inline-thread-highlight-active'
                    : 'cad-inline-thread-highlight'
                  decorations.push(
                    Decoration.inline(from, to, {
                      class: className,
                      'data-thread-id': thread.id,
                    }),
                  )
                }
              })
              return DecorationSet.create(state.doc, decorations)
            },
          },
        }),
      ]
    },
  })
}

// A read-only editor still holds a text selection, but a comment on it would have nowhere to go.
/** @riviere-role ui-component */
export function resolvePassageCommentTarget(input: {
  readonly doc: ProseMirrorNode
  readonly from: number
  readonly to: number
  readonly editable: boolean
}): PassageCommentTarget | undefined {
  if (!input.editable || input.to <= input.from) {
    return undefined
  }
  const quote = input.doc.textBetween(input.from, input.to, ' ').trim()
  if (quote.length === 0) {
    return undefined
  }
  return {
    anchor: {
      quote,
      prefix: input.doc.textBetween(Math.max(0, input.from - 24), input.from, ' '),
      suffix: input.doc.textBetween(input.to, Math.min(input.doc.content.size, input.to + 24), ' '),
      headingPath: findNearestHeadingText(input.doc, input.from),
    },
    to: input.to,
  }
}

function findNearestHeadingText(doc: ProseMirrorNode, targetPos: number): string {
  let nearestHeading = 'Document'
  doc.descendants((node, pos) => {
    if (pos <= targetPos && node.type.name === 'heading') {
      const text = node.textContent.trim()
      if (text.length > 0) {
        nearestHeading = text
      }
    }
  })
  return nearestHeading
}

/** @riviere-role ui-component */
export function PlanningDocEditor({
  document,
  inlineThreads,
  agentEdits,
  selectedThreadId,
  saveState,
  conflictMessage,
  expanded,
  notifyRequest,
  onPassageTopsChange,
  onMarkDirty,
  onSaveMarkdown,
  onReloadLatest,
  onStartCommentThread,
  onSelectThread,
  onAcknowledgeEdit,
}: Readonly<PlanningDocEditorProps>): ReactElement {
  const [draftMarkdown, setDraftMarkdown] = useState(document.markdown)
  const [commentChip, setCommentChip] = useState<PassageCommentChip | undefined>(undefined)
  const [editorSurface, setEditorSurface] = useState<HTMLDivElement | null>(null)
  const suppressUpdateRef = useRef(false)
  const answeredNotifyRef = useRef(notifyRequest)
  const acknowledgedNoticeIdsRef = useRef(new Set<string>())
  const highlightConfigRef = useRef<HighlightConfig>({
    threads: inlineThreads,
    selectedThreadId,
  })

  const syncCommentChip = useCallback((activeEditor: TipTapEditor) => {
    const { from, to } = activeEditor.state.selection
    const target = resolvePassageCommentTarget({
      doc: activeEditor.state.doc,
      from,
      to,
      editable: activeEditor.isEditable,
    })
    if (target === undefined) {
      setCommentChip(undefined)
      return
    }
    const endOfSelection = activeEditor.view.coordsAtPos(target.to)
    const editorOrigin = activeEditor.view.dom.getBoundingClientRect()
    setCommentChip({
      anchor: target.anchor,
      top: endOfSelection.bottom - editorOrigin.top + 4,
      left: endOfSelection.right - editorOrigin.left + 4,
    })
  }, [])

  const extensions = useMemo(
    () => [StarterKit, createInlineHighlightExtension(highlightConfigRef)],
    [],
  )

  const editor = useEditor({
    extensions,
    content: markdownToHtml(document.markdown),
    onUpdate({ editor: updatedEditor }) {
      if (suppressUpdateRef.current) {
        return
      }
      const nextMarkdown = htmlToMarkdown(updatedEditor.getHTML())
      setDraftMarkdown(nextMarkdown)
      onMarkDirty()
    },
    onSelectionUpdate({ editor: updatedEditor }) {
      syncCommentChip(updatedEditor)
    },
  })

  const loadedDocKey = `${document.epicSlug}:${document.docType}:${document.revision}`
  const lastLoadedKeyRef = useRef(loadedDocKey)

  useEffect(() => {
    if (lastLoadedKeyRef.current === loadedDocKey) {
      return
    }
    lastLoadedKeyRef.current = loadedDocKey
    setDraftMarkdown(document.markdown)
    if (editor !== null) {
      suppressUpdateRef.current = true
      editor.commands.setContent(markdownToHtml(document.markdown), false)
      suppressUpdateRef.current = false
    }
  }, [loadedDocKey, document.markdown, editor])

  useEffect(() => {
    highlightConfigRef.current = { threads: inlineThreads, selectedThreadId }
    if (editor !== null) {
      editor.view.dispatch(editor.state.tr.setMeta('cadThreadHighlightSync', true))
    }
  }, [editor, inlineThreads, selectedThreadId])

  useEffect(() => {
    for (const notice of agentEdits) {
      // A change the agent made needs no answer: the draft on the page is the change, so reading it
      // retires the receipt. A proposal does need an answer, and that answer is the comment thread
      // the agent opened on the passage, so a proposal stays open until the reader replies there.
      if (notice.kind !== 'applied') {
        continue
      }
      if (notice.acknowledged || notice.docType !== document.docType) {
        continue
      }
      if (acknowledgedNoticeIdsRef.current.has(notice.id)) {
        continue
      }
      acknowledgedNoticeIdsRef.current.add(notice.id)
      void onAcknowledgeEdit(notice.id).catch(() => undefined)
    }
  }, [agentEdits, document.docType, onAcknowledgeEdit])

  useEffect(() => {
    if (editorSurface === null) {
      return
    }
    const surface = editorSurface
    function reportPassageTops(): void {
      onPassageTopsChange(readPassageTops(surface))
    }
    reportPassageTops()
    // The passages are measured where they sit in the window, and so is the margin's plate layer.
    // The workspace scrolls in one seat, so a scroll moves both by the same amount: the report is
    // what keeps the two measurements in the same frame, and a scroll does not bubble, so the
    // report is caught on the way down to whichever element scrolled.
    window.document.addEventListener('scroll', reportPassageTops, true)
    window.addEventListener('resize', reportPassageTops)
    return () => {
      window.document.removeEventListener('scroll', reportPassageTops, true)
      window.removeEventListener('resize', reportPassageTops)
    }
  }, [editorSurface, inlineThreads, expanded, document.revision, onPassageTopsChange])

  useEffect(() => {
    if (saveState !== 'dirty') {
      return
    }
    const timer = window.setTimeout(() => {
      void onSaveMarkdown(draftMarkdown, document.revision)
    }, 550)
    return () => {
      window.clearTimeout(timer)
    }
  }, [saveState, draftMarkdown, document.revision, onSaveMarkdown])

  // Notifying the agent means writing the draft now instead of waiting for the autosave timer.
  useEffect(() => {
    if (notifyRequest === answeredNotifyRef.current) {
      return
    }
    answeredNotifyRef.current = notifyRequest
    if (saveState !== 'dirty') {
      return
    }
    void onSaveMarkdown(draftMarkdown, document.revision)
  }, [notifyRequest, saveState, draftMarkdown, document.revision, onSaveMarkdown])

  // The paper card is the width of the centre column, as the mockup draws it, so its left edge
  // lines up with the stage strip above it. The prose keeps its measure inside the card.
  const documentWidthClass = expanded ? 'w-full' : 'cad-prose-measure mx-auto'

  return (
    <div className="space-y-3">
      {conflictMessage === undefined ? null : (
        <ErrorNotice
          title="Revision conflict detected"
          message={conflictMessage}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  void onReloadLatest()
                }}
              >
                Reload Latest
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  void copyDraftToClipboard(draftMarkdown)
                }}
              >
                Copy Your Draft
              </Button>
            </div>
          }
        />
      )}

      <div className="cad-paper-surface">
        <div className="px-6 pt-3 pb-5">
          <div
            ref={setEditorSurface}
            className={`cad-tiptap-editor relative ${documentWidthClass}`}
            onClick={(event) => {
              const target = event.target
              if (!(target instanceof HTMLElement)) {
                return
              }
              const threadTarget = target.closest('[data-thread-id]')
              const threadId = threadTarget?.getAttribute('data-thread-id')
              if (threadId) {
                onSelectThread(threadId)
              }
            }}
          >
            <EditorContent editor={editor} />
            {commentChip === undefined ? null : (
              <span
                className="absolute z-10"
                style={{
                  top: `${String(commentChip.top)}px`,
                  left: `${String(commentChip.left)}px`,
                  transform: 'translateX(-100%)',
                }}
              >
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    onStartCommentThread(commentChip.anchor)
                    setCommentChip(undefined)
                  }}
                >
                  Comment
                </Button>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
