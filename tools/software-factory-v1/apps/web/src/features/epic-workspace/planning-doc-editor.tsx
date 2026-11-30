import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { EditorContent, Extension, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'

type TipTapEditor = NonNullable<ReturnType<typeof useEditor>>
import { Fragment, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { Button, ErrorNotice, SegmentedControl } from '../../design-system/primitives'
import { copyDraftToClipboard } from './clipboard'
import { htmlToMarkdown, markdownToHtml } from './markdown-codec'

const DOC_FILENAMES: Readonly<Record<PlanningDocumentType, string>> = {
  'problem-definition': 'problem.md',
  'solution-exploration': 'exploration.md',
  prd: 'prd.md',
  architecture: 'architecture.md',
  dogfooding: 'dogfooding.md',
  delivery: 'delivery.md',
}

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
  readonly busy: boolean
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

function extractFallbackAnchorFromMarkdown(markdown: string): TextPassageAnchor {
  const lines = markdown
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
  const heading = lines.find((line) => line.startsWith('#'))
  const bodyLine = lines.find((line) => !line.startsWith('#')) ?? heading ?? 'Section passage'
  return {
    quote: bodyLine.slice(0, 120),
    prefix: '',
    suffix: '',
    headingPath: (heading ?? 'Document').replace(/^#+\s*/, ''),
  }
}

function findNearestHeadingText(editor: TipTapEditor, targetPos: number): string {
  let nearestHeading = 'Document'
  editor.state.doc.descendants((node, pos) => {
    if (pos <= targetPos && node.type.name === 'heading') {
      const text = node.textContent.trim()
      if (text.length > 0) {
        nearestHeading = text
      }
    }
  })
  return nearestHeading
}

function extractSelectionAnchor(
  editor: TipTapEditor | null,
  markdown: string,
  mode: 'rich' | 'source',
): TextPassageAnchor {
  if (mode === 'source' || editor === null) {
    return extractFallbackAnchorFromMarkdown(markdown)
  }

  const { from, to } = editor.state.selection
  if (to > from) {
    const quote = editor.state.doc.textBetween(from, to, ' ').trim()
    if (quote.length > 0) {
      const prefix = editor.state.doc.textBetween(Math.max(0, from - 24), from, ' ')
      const suffix = editor.state.doc.textBetween(
        to,
        Math.min(editor.state.doc.content.size, to + 24),
        ' ',
      )
      const heading = findNearestHeadingText(editor, from)
      return {
        quote,
        prefix,
        suffix,
        headingPath: heading,
      }
    }
  }

  return extractFallbackAnchorFromMarkdown(markdown)
}

function resolveSaveLabel(saveState: DocumentSaveState): string {
  if (saveState === 'conflict') {
    return 'CONFLICT'
  }
  if (saveState === 'saving') {
    return 'SAVING…'
  }
  if (saveState === 'dirty') {
    return 'MODIFIED'
  }
  return 'SAVED'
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
  busy,
  onMarkDirty,
  onSaveMarkdown,
  onReloadLatest,
  onStartCommentThread,
  onSelectThread,
  onAcknowledgeEdit,
}: Readonly<PlanningDocEditorProps>): ReactElement {
  const [mode, setMode] = useState<'rich' | 'source'>('rich')
  const [draftMarkdown, setDraftMarkdown] = useState(document.markdown)
  const suppressUpdateRef = useRef(false)
  const autosaveTimerRef = useRef<number | undefined>(undefined)
  const highlightConfigRef = useRef<HighlightConfig>({
    threads: inlineThreads,
    selectedThreadId,
  })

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
    if (saveState !== 'dirty') {
      return
    }
    const timer = window.setTimeout(() => {
      void onSaveMarkdown(draftMarkdown, document.revision)
    }, 550)
    autosaveTimerRef.current = timer
    return () => {
      window.clearTimeout(timer)
    }
  }, [saveState, draftMarkdown, document.revision, onSaveMarkdown])

  function handleModeChange(nextMode: 'rich' | 'source'): void {
    if (nextMode === mode) {
      return
    }
    if (nextMode === 'rich' && editor !== null) {
      suppressUpdateRef.current = true
      editor.commands.setContent(markdownToHtml(draftMarkdown), false)
      suppressUpdateRef.current = false
    }
    setMode(nextMode)
  }

  function handleManualSave(): void {
    if (autosaveTimerRef.current !== undefined) {
      window.clearTimeout(autosaveTimerRef.current)
    }
    void onSaveMarkdown(draftMarkdown, document.revision)
  }

  const unreadEdits = agentEdits.filter(
    (notice) => !notice.acknowledged && notice.docType === document.docType,
  )
  const docPath = `artifacts/planning/PRDs/${document.epicSlug}/${DOC_FILENAMES[document.docType]}`
  const widthClass = expanded ? 'mx-auto w-full' : 'cad-prose-measure mx-auto'

  return (
    <div className="space-y-3">
      {conflictMessage === undefined ? (
        <Fragment />
      ) : (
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

      <div className={`${widthClass} cad-paper-surface`}>
        <div className="cad-paper-bar flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
          <span className="truncate">{docPath}</span>
          <div className="flex flex-wrap items-center gap-2">
            <span>EDITABLE · {resolveSaveLabel(saveState)}</span>
            <SegmentedControl
              ariaLabel="Document editor mode"
              options={[
                { value: 'rich', label: 'Rich' },
                { value: 'source', label: 'Source Markdown' },
              ]}
              value={mode}
              onValueChange={handleModeChange}
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                onStartCommentThread(extractSelectionAnchor(editor, draftMarkdown, mode))
              }}
            >
              + Comment
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={saveState === 'saving'}
              onClick={handleManualSave}
            >
              Save
            </Button>
          </div>
        </div>

        <div className="px-6 py-5">
          {unreadEdits.map((notice) => (
            <div
              key={notice.id}
              className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-cad border border-[var(--cad-teal)]/35 bg-[var(--cad-teal)]/6 px-3 py-2.5 text-[12.5px]"
            >
              <div className="min-w-0 flex-1">
                <b className="block font-mono text-[10.5px] text-[var(--cad-teal-ink)] uppercase">
                  {notice.kind === 'applied' ? 'Agent edit applied' : 'Agent edit proposed'}
                </b>
                <span className="text-[var(--cad-ink)]">{notice.summary}</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  void onAcknowledgeEdit(notice.id)
                }}
              >
                Acknowledge
              </Button>
            </div>
          ))}

          {mode === 'rich' ? (
            <div
              className="cad-tiptap-editor"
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
            </div>
          ) : (
            <textarea
              aria-label="Source Markdown"
              rows={20}
              value={draftMarkdown}
              onChange={(event) => {
                setDraftMarkdown(event.target.value)
                onMarkDirty()
              }}
              className="w-full rounded-cad border border-[var(--cad-line)] bg-white p-3 font-mono text-[12px] leading-relaxed text-[var(--cad-ink)] outline-none focus:border-[var(--cad-blue)]"
            />
          )}
        </div>
      </div>
    </div>
  )
}
