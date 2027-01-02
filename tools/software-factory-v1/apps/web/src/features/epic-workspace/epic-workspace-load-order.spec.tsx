import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { FactoryEpicWorkspaceData } from '../../runtime/factory-client'
import { FactoryClientProvider } from '../../runtime/factory-context'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { useEpicWorkspaceState } from './use-epic-workspace-state'

const EPIC_SLUG = 'software-factory-ux'

const EMPTY_STORAGE: KeyValueStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
}

async function openWithTwoReadsWaiting() {
  const client = new LocalFactoryClient({ storage: EMPTY_STORAGE })
  const workspace = await client.getEpicWorkspace(EPIC_SLUG)
  const waitingReads: ((answer: FactoryEpicWorkspaceData) => void)[] = []
  vi.spyOn(client, 'getEpicWorkspace').mockImplementation(
    () =>
      new Promise((resolve) => {
        waitingReads.push(resolve)
      }),
  )
  const { result } = renderHook(() => useEpicWorkspaceState(EPIC_SLUG), {
    wrapper: ({ children }: { readonly children: ReactNode }): ReactElement => (
      <FactoryClientProvider client={client}>{children}</FactoryClientProvider>
    ),
  })
  act(() => {
    void result.current.loadWorkspace()
  })
  return {
    shownTitle: () => result.current.workspace?.epic.title,
    savePrd: async () => {
      const prd = workspace.documents.find((document) => document.docType === 'prd')
      await act(async () => {
        await result.current.handleSaveMarkdown({
          epicSlug: EPIC_SLUG,
          docType: 'prd',
          markdown: `${String(prd?.markdown)}\n\nA line from the person.\n`,
          expectedRevision: String(prd?.revision),
        })
      })
    },
    answerRead: async (position: number, title: string) => {
      await act(async () => {
        waitingReads[position]?.({ ...workspace, epic: { ...workspace.epic, title } })
      })
    },
  }
}

describe('useEpicWorkspaceState when two reads overlap', () => {
  it('shows the first answer without waiting for the second read', async () => {
    const { answerRead, shownTitle } = await openWithTwoReadsWaiting()

    await answerRead(0, 'First answer')

    await waitFor(() => {
      expect(shownTitle()).toBe('First answer')
    })
  })

  it('keeps the newer answer when the older read answers last', async () => {
    const { answerRead, shownTitle } = await openWithTwoReadsWaiting()

    await answerRead(1, 'Newer answer')
    await waitFor(() => {
      expect(shownTitle()).toBe('Newer answer')
    })
    await answerRead(0, 'Older answer')

    expect(shownTitle()).toBe('Newer answer')
  })

  it('ignores a read from before a save that answers after it', async () => {
    const { answerRead, savePrd, shownTitle } = await openWithTwoReadsWaiting()

    await savePrd()
    await answerRead(1, 'From before the save')

    expect(shownTitle()).toBeUndefined()
    await answerRead(2, 'From after the save')
    await waitFor(() => {
      expect(shownTitle()).toBe('From after the save')
    })
  })
})
