import { afterAll, describe, expect, it } from 'vitest'
import { openFactoryPage } from './support/factory-page'
import { EPIC } from './support/factory-screens'
import { FactoryE2eError } from './support/factory-server'

const { page, pageErrors, open, waitForText, close } = await openFactoryPage('epic-workspace', 4854)

async function openPrd(): Promise<void> {
  await open(`/epics/${EPIC}?doc=prd`)
  await waitForText('Stages (8)')
}

async function stageSignalColour(): Promise<string> {
  const colour = await page.evaluate(() => {
    const signal = [...document.querySelectorAll('span')].find((element) =>
      /^STAGE \d+ OF \d+ · /.test(element.innerText.trim()),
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

async function coveredMenuItems(): Promise<readonly string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[role="menuitem"]')].flatMap((item) => {
      const { left, top, width, height } = item.getBoundingClientRect()
      const onTop = document.elementFromPoint(left + width / 2, top + height / 2)
      return item.contains(onTop) ? [] : [item.textContent]
    }),
  )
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
  it('shows the epic code above its eight stages', async () => {
    await open(`/epics/${EPIC}`)

    expect(await waitForText('Stages (8)')).toContain('EP-15')
  })

  it('shows no issue tracker before the Task creation stage is selected', async () => {
    await open(`/epics/${EPIC}`)

    expect(await waitForText('Software Factory UX')).not.toContain('GITHUB ISSUE TRACKER')
  })

  it('shows the milestone tickets after a click on the Task creation stage', async () => {
    await open('/epics/role-check-incremental-cache')
    await waitForText('Stages (8)')

    await page.getByRole('listitem').filter({ hasText: 'Task creation' }).click()

    expect(await waitForText('M1 ·')).toContain('GITHUB ISSUE TRACKER')
  })

  it('offers a menu on the epic code', async () => {
    await openPrd()

    expect(await page.getByRole('button', { name: 'EP-15' }).getAttribute('aria-haspopup')).toBe(
      'menu',
    )
  })

  it('opens the list of epics on top of the panels below it', async () => {
    await open('/epics/role-check-incremental-cache')
    await waitForText('Planning is complete')

    await page.getByRole('button', { name: 'EP-14' }).click()
    await page.getByRole('menuitem').first().waitFor()

    expect(await coveredMenuItems()).toStrictEqual([])
  })

  it('says that the agent is synced', async () => {
    await openPrd()

    expect(await page.getByRole('button', { name: 'Agent synced' }).count()).toBe(1)
  })

  it('shows no save button, because the document saves itself', async () => {
    await openPrd()

    expect(await page.getByRole('button', { name: /save/i }).count()).toBe(0)
    expect(await page.getByText('unsaved').count()).toBe(0)
  })

  it('shows the stage signal in the amber ink of the design system', async () => {
    await openPrd()

    expect(await stageSignalColour()).toBe(await designTokenColour('--cad-amber-ink'))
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
    await page.getByRole('button', { name: /All Epics/ }).click()
    await saved

    await openPrd()

    expect(await waitForText('Gamma')).toContain('Gamma')
  })

  it('reports no console or page errors', () => {
    expect(pageErrors).toStrictEqual([])
  })
})
