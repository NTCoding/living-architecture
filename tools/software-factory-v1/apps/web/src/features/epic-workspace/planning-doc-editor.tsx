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
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react'
import type { AgentSyncState } from '../../design-system/primitives'
import { copyDraftToClipboard } from './clipboard'
import { DocumentCrownHeader, documentWidthClass } from './document-crown-header'
import { extractCrownDocumentText } from './document-crown-text'
import { readDocumentHeadings } from './document-outline'
import { DraftConflictNotice } from './draft-conflict-notice'
import { readPassageTops, revealInWorkspaceSeat } from './passage-alignment'
import { PassageCommentChip, type PassageCommentChipPlacement } from './passage-comment-chip'
import { planningDocumentFileName } from './planning-document-labels'
import { planningEditorExtensions } from './planning-editor-extensions'
import { resolveInlineThreadRanges, groupHighlightRanges } from './resolve-inline-thread-ranges'
import { usePlanningDraft, type SavePlanningDraft } from './use-planning-draft'

type TipTapEditor = NonNullable<ReturnType<typeof useEditor>>

const CHIP_GAP_BELOW_SELECTION = 8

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
  readonly onNotifyAgent: () => Promise<void> | void
  readonly onPassageTopsChange: (tops: Readonly<Record<string, number>>) => void
  readonly onRevisionShown: (revision: string) => void
  readonly onMarkDirty: () => void
  readonly onSaveMarkdown: SavePlanningDraft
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

const HIGHLIGHT_PLUGIN_KEY = new PluginKey('cadInlineThreadHighlights')
const DRAWN_HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6'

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
  const headings: string[] = []
  doc.descendants((node, pos) => {
    const text = node.textContent.trim()
    if (pos <= targetPos && node.type.name === 'heading' && text.length > 0) {
      headings.push(text)
    }
  })
  return headings.at(-1) ?? 'Document'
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
  onNotifyAgent,
  onPassageTopsChange,
  onRevisionShown,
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
  const draft = usePlanningDraft(document, onSaveMarkdown)
  const { opened, save: saveDraft } = draft
  const [commentChip, setCommentChip] = useState<PassageCommentChipPlacement | undefined>(undefined)
  const [editorSurface, setEditorSurface] = useState<HTMLDivElement | null>(null)
  // The outline reads the body markdown the editor is drawn from, so an entry can only name a
  // heading the page actually holds.
  const outline = useMemo(
    () => readDocumentHeadings(crownText.bodyMarkdown),
    [crownText.bodyMarkdown],
  )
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
      top: endOfSelection.bottom - editorOrigin.top + CHIP_GAP_BELOW_SELECTION,
      left: endOfSelection.right - editorOrigin.left + 4,
    })
  }, [])

  const extensions = useMemo(
    () => [...planningEditorExtensions(), createInlineHighlightExtension(highlightConfigRef)],
    [],
  )

  const editor = useEditor({
    extensions,
    content: opened.body.content,
    onUpdate({ editor: updatedEditor }) {
      if (draft.edit(updatedEditor.getJSON())) {
        onMarkDirty()
      }
    },
    onSelectionUpdate({ editor: updatedEditor }) {
      syncCommentChip(updatedEditor)
    },
  })

  useLayoutEffect(() => {
    onRevisionShown(draft.revision)
  }, [draft.revision, onRevisionShown])

  const drawnRef = useRef(opened)

  useEffect(() => {
    if (editor === null || drawnRef.current === opened) {
      return
    }
    drawnRef.current = opened
    const { from, to } = editor.state.selection
    editor.commands.setContent(opened.body.content, false)
    editor.commands.setTextSelection({ from, to })
  }, [opened, editor])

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
      void saveDraft()
    }, 550)
    return () => {
      window.clearTimeout(timer)
    }
  }, [saveState, draft.markdown, saveDraft])

  const fileName = planningDocumentFileName(document.docType)
  const showDraftNotice = document.status === 'draft' || crownText.hadGeneratedNotice

  function revealHeading(headingIndex: number): void {
    const headings = editorSurface?.querySelectorAll<HTMLElement>(DRAWN_HEADING_SELECTOR) ?? []
    const heading = Array.from(headings).filter(
      (drawn) => String(drawn.textContent).trim().length > 0,
    )[headingIndex]
    if (heading !== undefined) {
      revealInWorkspaceSeat(heading)
    }
  }

  async function handleCrownNotify(): Promise<void> {
    if (saveState === 'conflict') {
      return
    }
    if (await saveDraft()) {
      await onNotifyAgent()
    }
  }

  return (
    <div className="space-y-3">
      {conflictMessage === undefined ? null : (
        <DraftConflictNotice
          message={conflictMessage}
          onReloadLatest={async () => {
            draft.discard()
            await onReloadLatest()
          }}
          onCopyDraft={() => {
            void copyDraftToClipboard(draft.markdown)
          }}
        />
      )}

      <div className="cad-read-crown-sheet">
        <DocumentCrownHeader
          stageLabel={stageLabel}
          approved={document.status === 'approved'}
          crownTitle={crownText.crownTitle}
          fileName={fileName}
          showDraftNotice={showDraftNotice}
          syncState={syncState}
          wide={expanded}
          outline={outline}
          onNotify={() => {
            void handleCrownNotify()
          }}
          onRevealHeading={revealHeading}
        />

        <div className="px-8 py-7">
          <div
            ref={setEditorSurface}
            className={`cad-tiptap-editor relative ${documentWidthClass(expanded)}`}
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
              <PassageCommentChip
                chip={commentChip}
                onComment={(anchor) => {
                  onStartCommentThread(anchor)
                  setCommentChip(undefined)
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
