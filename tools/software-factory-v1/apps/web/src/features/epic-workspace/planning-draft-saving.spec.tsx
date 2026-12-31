import type { PlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import type { JSONContent } from '@tiptap/react'
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { loadPlanningMarkdown } from './planning-markdown'
import { usePlanningDraft } from './use-planning-draft'

const OPENED: PlanningDocumentSnapshot = {
  epicSlug: 'ddd-expertise',
  docType: 'prd',
  title: 'DDD Expertise',
  markdown: '# DDD Expertise\nOpening words.\n',
  revision: 'revision-1',
  status: 'draft',
  updatedAt: '2026-12-04T09:00:00.000Z',
}

const CHANGED_ELSEWHERE: PlanningDocumentSnapshot = {
  ...OPENED,
  markdown: '# DDD Expertise\nWords from the agent.\n',
  revision: 'revision-agent',
}

function bodyOf(markdown: string): JSONContent {
  return loadPlanningMarkdown(markdown).content
}

function openDraft(save: (markdown: string, revision: string) => Promise<string | undefined>) {
  return renderHook(
    ({ document }: { readonly document: PlanningDocumentSnapshot }) =>
      usePlanningDraft(document, save),
    { initialProps: { document: OPENED } },
  )
}

describe('usePlanningDraft', () => {
  it('saves nothing when the person wrote nothing', async () => {
    const save = vi.fn(async () => 'revision-2')
    const { result } = openDraft(save)

    await act(async () => result.current.save())

    expect(save).not.toHaveBeenCalled()
  })

  it('has nothing to save once an edit is undone', () => {
    const { result } = openDraft(async () => 'revision-2')
    act(() => {
      result.current.edit(bodyOf('Changed words.'))
    })

    act(() => {
      result.current.edit(result.current.opened.body.content)
    })

    expect(result.current.markdown).toBe(OPENED.markdown)
  })

  it('saves words typed during a save against the revision that save produced', async () => {
    const finishFirstSave: ((revision: string) => void)[] = []
    const save = vi
      .fn<(markdown: string, revision: string) => Promise<string | undefined>>()
      .mockReturnValueOnce(
        new Promise((resolve) => {
          finishFirstSave.push(resolve)
        }),
      )
      .mockResolvedValueOnce('revision-3')
    const { result } = openDraft(save)

    await act(async () => {
      result.current.edit(bodyOf('First.\n'))
      const first = result.current.save()
      await Promise.resolve()
      result.current.edit(bodyOf('First. Second.\n'))
      const second = result.current.save()
      finishFirstSave.forEach((finish) => {
        finish('revision-2')
      })
      await Promise.all([first, second])
    })

    expect(save.mock.calls).toStrictEqual([
      ['# DDD Expertise\n\nFirst.\n', 'revision-1'],
      ['# DDD Expertise\n\nFirst. Second.\n', 'revision-2'],
    ])
  })

  it('leaves the page as it is when its own save comes back', async () => {
    const { result, rerender } = openDraft(async () => 'revision-2')
    const drawnBefore = result.current.opened
    await act(async () => {
      result.current.edit(bodyOf('Changed words.\n'))
      await result.current.save()
    })

    rerender({
      document: {
        ...OPENED,
        markdown: '# DDD Expertise\n\nChanged words.\n',
        revision: 'revision-2',
      },
    })

    expect(result.current.opened).toBe(drawnBefore)
  })

  it('opens a document that changed elsewhere when nothing is unsaved', () => {
    const { result, rerender } = openDraft(async () => 'revision-2')

    rerender({ document: CHANGED_ELSEWHERE })

    expect(result.current.opened.markdown).toBe(CHANGED_ELSEWHERE.markdown)
  })

  it('keeps unsaved words when the document changed elsewhere', () => {
    const { result, rerender } = openDraft(async () => 'revision-2')
    act(() => {
      result.current.edit(bodyOf('My words.\n'))
    })

    rerender({ document: CHANGED_ELSEWHERE })

    expect(result.current.markdown).toBe('# DDD Expertise\n\nMy words.\n')
  })

  it('saves unsaved words against the revision they were written on', async () => {
    const save = vi.fn(async () => undefined)
    const { result, rerender } = openDraft(save)
    act(() => {
      result.current.edit(bodyOf('My words.\n'))
    })
    rerender({ document: CHANGED_ELSEWHERE })

    await act(async () => result.current.save())

    expect(save).toHaveBeenCalledWith('# DDD Expertise\n\nMy words.\n', 'revision-1')
  })

  it('opens the latest document when the person gives up their words', () => {
    const { result, rerender } = openDraft(async () => undefined)
    act(() => {
      result.current.edit(bodyOf('My words.\n'))
    })
    rerender({ document: CHANGED_ELSEWHERE })

    act(() => {
      result.current.discard()
    })

    expect(result.current.markdown).toBe(CHANGED_ELSEWHERE.markdown)
  })

  it('shows the revision that its own save became', async () => {
    const { result } = openDraft(vi.fn(async () => 'revision-2'))

    await act(async () => {
      result.current.edit(bodyOf('My words.\n'))
      await result.current.save()
    })

    expect(result.current.revision).toBe('revision-2')
  })

  it('saves unsaved words when the page closes', async () => {
    const save = vi.fn(async () => 'revision-2')
    const { result, unmount } = openDraft(save)
    act(() => {
      result.current.edit(bodyOf('My words.\n'))
    })

    unmount()

    await vi.waitFor(() => {
      expect(save).toHaveBeenCalledWith('# DDD Expertise\n\nMy words.\n', 'revision-1')
    })
  })

  it('does not send a refused draft again when the page closes', async () => {
    const save = vi.fn(async () => undefined)
    const { result, unmount } = openDraft(save)
    await act(async () => {
      result.current.edit(bodyOf('My words.\n'))
      await result.current.save()
    })

    unmount()
    await Promise.resolve()

    expect(save).toHaveBeenCalledTimes(1)
  })
})
