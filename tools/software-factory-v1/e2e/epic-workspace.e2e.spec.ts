import { afterAll, describe, expect, it } from 'vitest'
import { openFactoryPage } from './support/factory-page'
import { EPIC } from './support/factory-screens'
import { FactoryE2eError } from './support/factory-server'

const { page, pageErrors, open, waitForText, close } = await openFactoryPage('epic-workspace', 4854)

async function openPrd(): Promise<void> {
  await open(`/epics/${EPIC}?doc=prd`)
  await waitForText('Planning complete')
}

async function stageSignalColour(): Promise<string> {
  const colour = await page.evaluate(() => {
    const bar = document.querySelector('[aria-label="What to do in this stage"]')
    const signal = [...(bar?.querySelectorAll('span') ?? [])].find(
      (element) => element.innerText.trim() === 'Ready for your review',
    )
    return signal === undefined ? null : getComputedStyle(signal).color
  })
  if (colour === null) {
    throw new FactoryE2eError('The stage signal is missing from the workspace.')
  }
  return colour
}

async function designTokenColour(token: string): Promise<string> {
  return page.evaluate((name: string) => {
    const probe = document.createElement('span')
    probe.style.color = `var(${name})`
    document.body.append(probe)
    const { color } = getComputedStyle(probe)
    probe.remove()
    return color
  }, token)
}

async function documentSaved(): Promise<void> {
  await page.waitForResponse(
    (response) => response.request().method() === 'PUT' && response.status() === 200,
    { timeout: 20000 },
  )
}

async function typeUntilSaved(words: string): Promise<void> {
  const saved = documentSaved()
  await page.keyboard.type(words)
  await saved
}

afterAll(async () => {
  await close()
})

describe('Epic workspace', () => {
  it('shows the title of the epic above its eight stages', async () => {
    await open(`/epics/${EPIC}`)
    await waitForText('Planning complete')

    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe('Software Factory UX')
    expect(await page.getByLabel('Planning stages').getByRole('listitem').count()).toBe(8)
  })

  it('shows the tickets of each milestone after a click on the Ticket creation stage', async () => {
    await open(`/epics/${EPIC}`)
    await waitForText('Planning complete')

    await page.getByRole('listitem').filter({ hasText: 'Ticket creation' }).click()

    expect(await waitForText('of 2 merged')).toContain('#503')
  })

  it('offers a menu with the other epics', async () => {
    await openPrd()

    expect(
      await page.getByRole('button', { name: 'Switch epic' }).getAttribute('aria-haspopup'),
    ).toBe('menu')
  })

  it('says at the top that no agent is connected', async () => {
    await openPrd()

    expect(await page.getByText('Planning agent not connected').count()).toBe(1)
  })

  it('shows no save button, because the document saves itself', async () => {
    await openPrd()

    expect(await page.getByRole('button', { name: /save/i }).count()).toBe(0)
    expect(await page.getByText('unsaved').count()).toBe(0)
  })

  it('shows the stage signal in the amber ink of the design system', async () => {
    await openPrd()

    expect(await stageSignalColour()).toBe(await designTokenColour('--cad-amber-ink-deep'))
  })

  it('keeps words together when the person types on after an autosave', async () => {
    await openPrd()
    await page.locator('.ProseMirror p').first().click()
    await typeUntilSaved('Alpha')
    await typeUntilSaved('Beta')

    await page.reload()

    expect(await waitForText('AlphaBeta')).toContain('AlphaBeta')
  })

  it('keeps words typed right before the person leaves the stage', async () => {
    await openPrd()
    await page.locator('.ProseMirror p').first().click()
    const saved = documentSaved()
    await page.keyboard.type('Gamma')
    await page.getByRole('button', { name: 'All epics' }).click()
    await saved

    await openPrd()

    expect(await waitForText('Gamma')).toContain('Gamma')
  })

  it('reports no console or page errors', () => {
    expect(pageErrors).toStrictEqual([])
  })
})
