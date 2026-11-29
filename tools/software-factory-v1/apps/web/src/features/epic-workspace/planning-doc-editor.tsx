import type {
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { EditorContent, Extension, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'

type TipTapEditor = NonNullable<ReturnType<typeof useEditor>>
import { Fragment, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import {
  Button,
  ErrorNotice,
  GlassPanel,
  SegmentedControl,
  StatusSignal,
} from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { copyDraftToClipboard } from './clipboard'
import { htmlToMarkdown, markdownToHtml } from './markdown-codec'

/** @riviere-role ui-component */
export type DocumentSaveState = 'saved' | 'dirty' | 'saving' | 'conflict'

/** @riviere-role ui-component */
export interface PlanningDocEditorProps {
  readonly document: PlanningDocumentSnapshot
  readonly inlineThreads: readonly CommentThreadSnapshot[]
  readonly selectedThreadId: string | undefined
  readonly saveState: DocumentSaveState
  readonly conflictMessage: string | undefined
  readonly onMarkDirty: () => void
  readonly onSaveMarkdown: (markdown: string, expectedRevision: string) => Promise<void>
  readonly onReloadLatest: () => Promise<void>
  readonly onStartCommentThread: (anchor: TextPassageAnchor) => void
  readonly onSelectThread: (threadId: string) => void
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

function resolveSaveTone(saveState: DocumentSaveState): SignalTone {
  if (saveState === 'conflict') {
    return 'crimson'
  }
  if (saveState === 'saving') {
    return 'amber'
  }
  if (saveState === 'dirty') {
    return 'cobalt'
  }
  return 'teal'
}

function resolveSaveLabel(saveState: DocumentSaveState): string {
  if (saveState === 'conflict') {
    return 'CONFLICT'
  }
  if (saveState === 'saving') {
    return 'SAVING'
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
  selectedThreadId,
  saveState,
  conflictMessage,
  onMarkDirty,
  onSaveMarkdown,
  onReloadLatest,
  onStartCommentThread,
  onSelectThread,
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

      <GlassPanel elevated padding="md">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cad-line)] pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-[var(--cad-font-head)] text-[16px] font-semibold text-[var(--cad-ink)]">
                {document.title}
              </h2>
              <span className="rounded-cad border border-[var(--cad-line)] bg-white/80 px-1.5 py-0.5 font-[var(--cad-font-mono)] text-[10px] text-[var(--cad-ink-3)]">
                {document.revision}
              </span>
              <StatusSignal label={resolveSaveLabel(saveState)} tone={resolveSaveTone(saveState)} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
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

          {mode === 'rich' ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1 border-b border-[var(--cad-line-soft)] pb-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                >
                  H2
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => editor?.chain().focus().toggleBold().run()}
                >
                  Bold
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => editor?.chain().focus().toggleBulletList().run()}
                >
                  List
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
                >
                  Code
                </Button>
              </div>

              <div
                className="cad-prose-measure cad-tiptap-editor rounded-cad border border-[var(--cad-line)] bg-white p-5"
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
            </div>
          ) : (
            <div className="cad-prose-measure">
              <textarea
                aria-label="Source Markdown"
                rows={18}
                value={draftMarkdown}
                onChange={(event) => {
                  setDraftMarkdown(event.target.value)
                  onMarkDirty()
                }}
                className="w-full rounded-cad border border-[var(--cad-line)] bg-white p-4 font-[var(--cad-font-mono)] text-[12px] leading-relaxed text-[var(--cad-ink)] outline-none focus:border-[var(--cad-blue)]"
              />
            </div>
          )}
        </div>
      </GlassPanel>
    </div>
  )
}
