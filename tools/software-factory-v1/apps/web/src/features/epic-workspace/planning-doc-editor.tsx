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
import {
  AgentSyncControl,
  Button,
  ErrorNotice,
  type AgentSyncState,
} from '../../design-system/primitives'
import { copyDraftToClipboard } from './clipboard'
import { extractCrownDocumentText, serializeCrownDocumentText } from './document-crown-text'
import { htmlToMarkdown, markdownToHtml } from './markdown-codec'
import { readPassageTops } from './passage-alignment'
import { planningDocumentFileName } from './planning-document-labels'
import { resolveInlineThreadRanges, groupHighlightRanges } from './resolve-inline-thread-ranges'

type TipTapEditor = NonNullable<ReturnType<typeof useEditor>>

/** @riviere-role ui-component */
export type DocumentSaveState = 'saved' | 'dirty' | 'saving' | 'conflict'

/** @riviere-role ui-component */
export interface PlanningDocEditorProps {
  readonly document: PlanningDocumentSnapshot
  readonly stageLabel: string
  readonly syncState: AgentSyncState
  readonly inlineThreads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly selectedThreadId: string | undefined
  readonly saveState: DocumentSaveState
  readonly conflictMessage: string | undefined
  readonly expanded: boolean
  readonly notifyRequest: number
  readonly onNotifyAgent: () => Promise<void> | void
  readonly onPassageTopsChange: (tops: Readonly<Record<string, number>>) => void
  readonly onMarkDirty: () => void
  readonly onSaveMarkdown: (markdown: string, expectedRevision: string) => Promise<boolean>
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

function highlightDecorations(doc: ProseMirrorNode, config: HighlightConfig): DecorationSet {
  const ranges = resolveInlineThreadRanges(doc, config.threads)
  if (ranges.length === 0) {
    return DecorationSet.empty
  }
  const decorations = groupHighlightRanges(ranges, config.threads).map((range) => {
    const isActive = range.threadIds.some((threadId) => threadId === config.selectedThreadId)
    const className = isActive
      ? 'cad-inline-thread-highlight cad-inline-thread-highlight-active'
      : 'cad-inline-thread-highlight'
    return Decoration.inline(range.from, range.to, {
      class: className,
      'data-thread-ids': range.threadIds.join(' '),
    })
  })
  return DecorationSet.create(doc, decorations)
}

function createInlineHighlightExtension(configRef: { current: HighlightConfig }): Extension {
  return Extension.create({
    name: 'cadInlineThreadHighlights',
    addProseMirrorPlugins() {
      return [
        new Plugin({
          key: HIGHLIGHT_PLUGIN_KEY,
          props: {
            decorations(state) {
              return highlightDecorations(state.doc, configRef.current)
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
  stageLabel,
  syncState,
  inlineThreads,
  agentEdits,
  selectedThreadId,
  saveState,
  conflictMessage,
  expanded,
  notifyRequest,
  onNotifyAgent,
  onPassageTopsChange,
  onMarkDirty,
  onSaveMarkdown,
  onReloadLatest,
  onStartCommentThread,
  onSelectThread,
  onAcknowledgeEdit,
}: Readonly<PlanningDocEditorProps>): ReactElement {
  const crownText = useMemo(
    () => extractCrownDocumentText(document.markdown, document.title),
    [document.markdown, document.title],
  )
  const [draftMarkdown, setDraftMarkdown] = useState(document.markdown)
  const [commentChip, setCommentChip] = useState<PassageCommentChip | undefined>(undefined)
  const [editorSurface, setEditorSurface] = useState<HTMLDivElement | null>(null)
  const suppressUpdateRef = useRef(false)
  const extractedHeadingTitleRef = useRef(crownText.extractedHeadingTitle)
  extractedHeadingTitleRef.current = crownText.extractedHeadingTitle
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
    content: markdownToHtml(crownText.bodyMarkdown),
    onUpdate({ editor: updatedEditor }) {
      if (suppressUpdateRef.current) {
        return
      }
      const nextBody = htmlToMarkdown(updatedEditor.getHTML())
      setDraftMarkdown(serializeCrownDocumentText(nextBody, extractedHeadingTitleRef.current))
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
      editor.commands.setContent(markdownToHtml(crownText.bodyMarkdown), false)
      suppressUpdateRef.current = false
    }
  }, [loadedDocKey, document.markdown, crownText.bodyMarkdown, editor])

  useEffect(() => {
    highlightConfigRef.current = { threads: inlineThreads, selectedThreadId }
    if (editor !== null) {
      editor.view.dispatch(editor.state.tr.setMeta('cadThreadHighlightSync', true))
    }
  }, [editor, inlineThreads, selectedThreadId])

  useEffect(() => {
    for (const notice of agentEdits) {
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

  const documentWidthClass = expanded ? 'w-full' : 'cad-prose-measure mx-auto'
  const fileName = planningDocumentFileName(document.docType)
  const eyebrow = `${stageLabel} · ${document.status === 'approved' ? 'Approved' : 'Draft'}`
  const showDraftNotice = document.status === 'draft' || crownText.hadGeneratedNotice

  async function handleCrownNotify(): Promise<void> {
    if (saveState === 'conflict') {
      return
    }
    if (saveState === 'dirty') {
      const saved = await onSaveMarkdown(draftMarkdown, document.revision)
      if (!saved) {
        return
      }
    }
    await onNotifyAgent()
  }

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

      <div className="cad-read-crown-sheet">
        <header className="cad-read-crown-head px-8 py-6">
          <div className={documentWidthClass}>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="font-mono text-[11px] font-semibold tracking-wider text-[var(--cad-navy-blue-ink)] uppercase">
                {eyebrow}
              </div>
              <AgentSyncControl
                dark
                state={syncState}
                onNotify={() => {
                  void handleCrownNotify()
                }}
              />
            </div>
            <h2 className="cad-type-o3-h1 m-0 mt-2 text-[var(--cad-navy-ink)]">
              {crownText.crownTitle}
            </h2>
            <p className="m-0 mt-2 font-mono text-[11px] text-[var(--cad-navy-muted-hi)]">
              {`${fileName} · ${document.status === 'approved' ? 'approved' : 'editable prose'}`}
            </p>
            {showDraftNotice ? (
              <p className="m-0 mt-1.5 text-[12.5px] leading-snug text-[var(--cad-navy-muted-hi)]">
                This draft was composed by an agent based on the responses you provided in the
                questionnaire.
              </p>
            ) : null}
          </div>
        </header>

        <div className="px-8 py-7">
          <div
            ref={setEditorSurface}
            className={`cad-tiptap-editor relative ${documentWidthClass}`}
            onClick={(event) => {
              const target = event.target
              if (!(target instanceof HTMLElement)) {
                return
              }
              const threadTarget = target.closest('[data-thread-ids]')
              const threadId = threadTarget?.getAttribute('data-thread-ids')?.split(' ')[0]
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
