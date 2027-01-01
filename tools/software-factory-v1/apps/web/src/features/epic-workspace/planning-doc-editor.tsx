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
import {
  AgentSyncControl,
  DocumentSheet,
  type AgentSyncState,
} from '../../design-system/primitives'
import { AgentEditNotice } from './agent-edit-notice'
import { copyDraftToClipboard } from './clipboard'
import { DocumentContents } from './document-contents'
import { extractCrownDocumentText } from './document-crown-text'
import { readDocumentHeadings } from './document-outline'
import { DraftConflictNotice } from './draft-conflict-notice'
import { draftCommentId, readPassageTops, revealInWorkspaceSeat } from './passage-alignment'
import { PassageCommentChip, type PassageCommentChipPlacement } from './passage-comment-chip'
import { planningEditorExtensions } from './planning-editor-extensions'
import {
  groupHighlightRanges,
  resolveInlineThreadRanges,
  type HighlightRange,
} from './resolve-inline-thread-ranges'
import { useAppliedEdits } from './use-applied-edits'
import { usePlanningDraft, type SavePlanningDraft } from './use-planning-draft'

const DRAFT_COMMENT_ID = draftCommentId()

type TipTapEditor = NonNullable<ReturnType<typeof useEditor>>

const CHIP_GAP_BELOW_SELECTION = 8

/** @riviere-role ui-component */
export type DocumentSaveState = 'saved' | 'dirty' | 'saving' | 'conflict'

/** @riviere-role ui-component */
export interface PlanningDocEditorProps {
  readonly document: PlanningDocumentSnapshot
  readonly syncState: AgentSyncState
  readonly inlineThreads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly selectedThreadId: string | undefined
  /** The passage of the comment that the person is writing. */
  readonly draftAnchor: TextPassageAnchor | undefined
  /** What the document is about. Its head shows this when its own title only repeats the epic. */
  readonly stageLabel: string
  readonly epicTitle: string
  readonly saveState: DocumentSaveState
  readonly conflictMessage: string | undefined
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
  readonly draftAnchor: TextPassageAnchor | undefined
}

/** @riviere-role ui-component */
export interface PassageCommentTarget {
  readonly anchor: TextPassageAnchor
  readonly to: number
}

const HIGHLIGHT_PLUGIN_KEY = new PluginKey('cadInlineThreadHighlights')
const DRAWN_HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6'

type HighlightState = 'open' | 'resolved' | 'active'

const HIGHLIGHT_CLASSES: Readonly<Record<HighlightState, string>> = {
  open: 'cad-inline-thread-highlight',
  resolved: 'cad-inline-thread-highlight cad-inline-thread-highlight-resolved',
  active: 'cad-inline-thread-highlight cad-inline-thread-highlight-active',
}

function highlight(range: HighlightRange, state: HighlightState): Decoration {
  return Decoration.inline(range.from, range.to, {
    class: HIGHLIGHT_CLASSES[state],
    'data-thread-ids': range.threadIds.join(' '),
  })
}

function highlightDecorations(doc: ProseMirrorNode, config: HighlightConfig): DecorationSet {
  const { threads, selectedThreadId, draftAnchor } = config
  const openIds = new Set(
    threads.filter((thread) => thread.status === 'open').map((thread) => thread.id),
  )
  function stateOf({ threadIds }: HighlightRange): HighlightState {
    if (threadIds.some((threadId) => threadId === selectedThreadId)) {
      return 'active'
    }
    return threadIds.some((threadId) => openIds.has(threadId)) ? 'open' : 'resolved'
  }
  const posted = groupHighlightRanges(resolveInlineThreadRanges(doc, threads), threads).map(
    (range) => highlight(range, stateOf(range)),
  )
  // On its own, because a new comment can be about a part of a passage that already has one.
  const draft =
    draftAnchor === undefined
      ? []
      : resolveInlineThreadRanges(doc, [{ id: DRAFT_COMMENT_ID, anchor: draftAnchor }]).map(
          ({ from, to }) => highlight({ from, to, threadIds: [DRAFT_COMMENT_ID] }, 'active'),
        )
  return DecorationSet.create(doc, [...posted, ...draft])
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
  syncState,
  inlineThreads,
  agentEdits,
  selectedThreadId,
  draftAnchor,
  stageLabel,
  epicTitle,
  saveState,
  conflictMessage,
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
  const appliedEdits = useAppliedEdits(agentEdits, document.docType, onAcknowledgeEdit)
  const highlightConfigRef = useRef<HighlightConfig>({
    threads: inlineThreads,
    selectedThreadId,
    draftAnchor,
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
    highlightConfigRef.current = { threads: inlineThreads, selectedThreadId, draftAnchor }
    if (editor !== null) {
      editor.view.dispatch(editor.state.tr.setMeta('cadThreadHighlightSync', true))
    }
  }, [editor, inlineThreads, selectedThreadId, draftAnchor])

  // A notice above the document moves every passage, and no box that is observed gets bigger then.
  useLayoutEffect(() => {
    if (editorSurface !== null) {
      onPassageTopsChange(readPassageTops(editorSurface))
    }
  })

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
    // The open contents or a picture in the document moves every passage.
    const observer = new ResizeObserver(reportPassageTops)
    for (const moved of [surface, surface.closest('[data-workspace-row]')]) {
      if (moved !== null) {
        observer.observe(moved)
      }
    }
    return () => {
      observer.disconnect()
      window.document.removeEventListener('scroll', reportPassageTops, true)
      window.removeEventListener('resize', reportPassageTops)
    }
  }, [editorSurface, inlineThreads, draftAnchor, document.revision, onPassageTopsChange])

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

      <AgentEditNotice {...appliedEdits} />

      <DocumentSheet
        title={crownText.crownTitle === epicTitle ? stageLabel : crownText.crownTitle}
        actions={
          <DocumentContents headings={outline} onRevealHeading={revealHeading}>
            <AgentSyncControl
              state={saveState === 'conflict' ? 'synced' : syncState}
              onNotify={() => {
                void handleCrownNotify()
              }}
            />
          </DocumentContents>
        }
      >
        <div
          ref={setEditorSurface}
          className="cad-tiptap-editor relative"
          onClick={(event) => {
            const target = event.target
            if (!(target instanceof HTMLElement)) {
              return
            }
            const threadTarget = target.closest('[data-thread-ids]')
            const threadId = threadTarget?.getAttribute('data-thread-ids')?.split(' ')[0]
            if (threadId && threadId !== DRAFT_COMMENT_ID) {
              onSelectThread(threadId)
            }
          }}
        >
          {editor?.isEmpty === true ? (
            <p className="pointer-events-none absolute text-body text-[var(--cad-ink-2)]">
              This document is empty.
            </p>
          ) : null}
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
      </DocumentSheet>
    </div>
  )
}
