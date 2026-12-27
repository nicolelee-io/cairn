import { BASE_URL } from './env.ts'
import { expect, isPhone, test } from './helpers/test.ts'
import { entriesPane, entryPane, fab, swipeAcross, typeInEditor } from './helpers/ui.ts'

test('write, save, read and edit an entry', async ({ page, api, journal }, info) => {
  await page.goto(`/j/${journal.id}`)
  await fab(page).click()

  await typeInEditor(
    page,
    '# Morning walk\n\nSaw a **heron** by the river. <img src=x onerror="window.__xss=1">',
  )
  await page.getByRole('button', { name: 'Add mood' }).click()
  await page.getByRole('group', { name: 'Mood' }).getByRole('button', { name: 'Anxious' }).click()
  await page.getByRole('button', { name: 'Star' }).click()
  await page.getByRole('button', { name: 'Save' }).click()

  // Save steps back to the reader, which renders the markdown.
  const reader = entryPane(page).getByRole('article')
  await expect(reader.getByRole('heading', { name: 'Morning walk' })).toBeVisible()
  await expect(reader.locator('strong')).toHaveText('heron')
  await expect(reader.getByRole('img', { name: 'Anxious' })).toBeVisible()
  await expect(reader.getByRole('button', { name: 'Star', pressed: true })).toBeVisible()
  // Raw HTML in an entry is shown as text, never run.
  await expect(reader).toContainText('<img src=x')
  expect(await page.evaluate(() => (window as { __xss?: number }).__xss)).toBeUndefined()

  // The card in the list.
  if (isPhone(info.project.name)) await page.getByRole('button', { name: 'Back' }).click()
  const card = entriesPane(page).getByRole('link', { name: /Morning walk/ })
  await expect(card).toContainText('Saw a heron by the river.')
  await expect(card.getByRole('img', { name: 'Anxious' })).toBeVisible()

  // Edit, save, and it survives a reload.
  await card.click()
  await entryPane(page).getByRole('link', { name: 'Edit', exact: true }).click()
  await typeInEditor(page, '\n\nLater: it came back.')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(reader).toContainText('Later: it came back.')
  await page.reload()
  await expect(entryPane(page).getByRole('article')).toContainText('Later: it came back.')

  const id = page.url().split('/entry/')[1]!
  const saved = await api.getEntry(id)
  expect(saved.entry).toMatchObject({ journalId: journal.id, mood: 'anxious', starred: true })
  expect(saved.entry.bodyMd).toMatch(/^# Morning walk\n\nSaw a \*\*heron\*\*/)
})

test('Ctrl+S saves and stays in the editor; Ctrl+Shift+S saves and closes', async ({
  page,
  api,
  journal,
}) => {
  await page.goto(`/j/${journal.id}/new`)
  await typeInEditor(page, '# Keep going\n\nFirst paragraph.')

  // A new entry: the first Ctrl+S creates it and carries on in the edit route, caret in the text.
  await page.keyboard.press('Control+s')
  await expect(page).toHaveURL(/\/entry\/[^/]+\/edit$/)
  const id = page.url().split('/entry/')[1]!.split('/')[0]!
  await expect(page.locator('.cm-content')).toContainText('First paragraph.')
  await expect(page.getByRole('button', { name: 'Save and close' })).toBeDisabled()

  // Still the same editor, so undo reaches back past the save.
  await page.keyboard.press('Control+z')
  await expect(page.locator('.cm-content')).not.toContainText('First paragraph.')
  await page.keyboard.press('Control+y')
  await expect(page.locator('.cm-content')).toContainText('First paragraph.')

  // Typing carries straight on, and the next Ctrl+S is an edit of the same entry.
  await page.keyboard.type('\n\nSecond paragraph.')
  await expect(page.getByRole('button', { name: 'Save and close' })).toBeEnabled()
  await page.keyboard.press('Control+s')
  await expect(page.getByRole('button', { name: 'Save and close' })).toBeDisabled()
  await expect
    .poll(async () => (await api.getEntry(id)).entry.bodyMd)
    .toContain('Second paragraph.')
  await expect(page).toHaveURL(/\/edit$/)

  // Ctrl+Shift+S saves and goes to the reader.
  await page.keyboard.type('\n\nThird paragraph.')
  await page.keyboard.press('Control+Shift+s')
  await expect(entryPane(page).getByRole('article')).toContainText('Third paragraph.')
  expect((await api.getEntry(id)).entry.bodyMd).toMatch(
    /^# Keep going\s+First paragraph\.\s*Second paragraph\.\s*Third paragraph\.$/,
  )
})

test('the first Ctrl+S of a new entry keeps the caret where it was', async ({
  page,
  api,
  journal,
}) => {
  await page.goto(`/j/${journal.id}/new`)
  await typeInEditor(page, '# Caret\n\nStart end.')
  // Mid-text, so neither the top nor the end would pass by luck.
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Control+s')
  await expect(page).toHaveURL(/\/entry\/[^/]+\/edit$/)
  const id = page.url().split('/entry/')[1]!.split('/')[0]!
  await page.keyboard.type('middle ')
  await page.keyboard.press('Control+Shift+s')
  await expect(entryPane(page).getByRole('article')).toContainText('Start middle end.')
  expect((await api.getEntry(id)).entry.bodyMd).toBe('# Caret\n\nStart middle end.')
})

test('typing while a new entry’s first save is on its way is kept', async ({
  page,
  api,
  journal,
}) => {
  // Hold the answer back until more has been typed, as a slow connection would.
  let answer = () => {}
  const held = new Promise<void>((resolve) => (answer = resolve))
  await page.route('**/api/entries', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    const response = await route.fetch()
    await held
    await route.fulfill({ response })
  })
  await page.goto(`/j/${journal.id}/new`)
  await typeInEditor(page, '# Slow save\n\nBefore.')
  const sent = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/api/entries'))
  await page.keyboard.press('Control+s')
  await sent
  await page.keyboard.type(' During.')
  answer()
  await expect(page).toHaveURL(/\/entry\/[^/]+\/edit$/)
  const id = page.url().split('/entry/')[1]!.split('/')[0]!
  await page.keyboard.type(' After.')
  await expect(page.locator('.cm-content')).toContainText('Before. During. After.')
  await expect(page.getByText('Restored your unsaved draft.')).toBeHidden()
  await page.keyboard.press('Control+Shift+s')
  await expect(entryPane(page).getByRole('article')).toContainText('Before. During. After.')
  expect((await api.getEntry(id)).entry.bodyMd).toBe('# Slow save\n\nBefore. During. After.')
})

test('a new entry started from a just-saved one is blank', async ({ page, journal }, info) => {
  test.skip(isPhone(info.project.name), 'the sidebar is beside the editor on desktop only')
  await page.goto(`/j/${journal.id}/new`)
  await typeInEditor(page, '# The one before')
  await page.keyboard.press('Control+s')
  await expect(page).toHaveURL(/\/entry\/[^/]+\/edit$/)
  // Straight from its editor to a new one, with no other page in between.
  await page
    .getByRole('navigation')
    .getByRole('link', { name: journal.name })
    .click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'New entry here' }).click()
  await expect(page).toHaveURL(/\/new$/)
  await expect(page.locator('.cm-content')).toBeVisible()
  await expect(page.locator('.cm-content')).not.toContainText('The one before')
})

test('an Open link pill appears while the caret is in a link', async ({ page, journal }) => {
  await page.goto(`/j/${journal.id}`)
  await fab(page).click()
  await typeInEditor(page, 'Read https://example.com/pill now')
  const pill = page.getByRole('button', { name: 'Open link' })
  await expect(pill).toBeHidden() // the caret is past the link
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft')
  await expect(pill).toBeVisible()
  const popup = page.waitForEvent('popup')
  await pill.click()
  expect((await popup).url()).toContain('example.com/pill')
})

test('moving the caret up past the top keeps it below the header', async ({
  page,
  api,
  journal,
}) => {
  const lines = Array.from({ length: 80 }, (_, i) => `Line ${i + 1}`).join('\n')
  const { entry } = await api.createEntry({ journalId: journal.id, bodyMd: `# Long\n\n${lines}` })
  await page.goto(`/j/${journal.id}/entry/${entry.id}/edit`)
  await page.locator('.cm-content').click()
  await page.keyboard.press('Control+End')
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowUp')
  const header = await page.locator('form > header').boundingBox()
  // The browser draws the caret, so measure the line it is on.
  const caretTop = await page.evaluate(() => {
    const node = document.getSelection()?.focusNode
    const el = node instanceof Element ? node : node?.parentElement
    return el?.closest('.cm-line')?.getBoundingClientRect().top ?? -1
  })
  expect(caretTop).toBeGreaterThanOrEqual(header!.y + header!.height)
})

test('clicking the empty space below a short text puts the caret in the text', async ({
  page,
  journal,
}) => {
  await page.goto(`/j/${journal.id}/new`)
  await typeInEditor(page, 'Short.')
  // Move focus away, then click near the bottom of the editor, well below the one line of text.
  await page.getByRole('button', { name: 'Star' }).focus()
  const box = (await page.locator('.cm-editor').boundingBox())!
  const line = (await page.locator('.cm-line').first().boundingBox())!
  expect(box.y + box.height - (line.y + line.height)).toBeGreaterThan(80)
  await page.mouse.click(box.x + box.width / 2, box.y + box.height - 12)
  await page.keyboard.type(' More.')
  await expect(page.locator('.cm-content')).toContainText('Short. More.')
})

test('the reader: journal chip leads the footer, and an archived journal explains the disabled buttons', async ({
  page,
  api,
  journal,
}) => {
  const { entry } = await api.createEntry({
    journalId: journal.id,
    bodyMd: '# Chip order',
    createdAt: Date.now(),
  } as never)
  await page.goto(`/entry/${entry.id}`)
  const chips = page.getByRole('article').locator('footer > div').first().locator('> *')
  await expect(chips.first()).toContainText(journal.name)

  const res = await page.request.patch(`/api/journals/${journal.id}`, {
    data: { archived: true },
    headers: { Origin: BASE_URL },
  })
  expect(res.ok()).toBe(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Star' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Star' })).toHaveAttribute(
    'title',
    'This journal is archived',
  )
})

test('swiping the reader goes to the older and newer entry, and stops at the ends', async ({
  page,
  api,
  journal,
  isMobile,
}) => {
  test.skip(!isMobile, 'a touch gesture')
  const at = (iso: string) => Date.parse(iso)
  await api.createEntry({
    journalId: journal.id,
    bodyMd: '# Oldest swipe',
    createdAt: at('2026-02-01T15:00:00Z'),
  })
  const middle = await api.createEntry({
    journalId: journal.id,
    bodyMd: '# Middle swipe',
    createdAt: at('2026-02-02T15:00:00Z'),
  })
  await api.createEntry({
    journalId: journal.id,
    bodyMd: '# Newest swipe',
    createdAt: at('2026-02-03T15:00:00Z'),
  })

  await page.goto(`/j/${journal.id}/entry/${middle.entry.id}`)
  const heading = (name: string) => page.getByRole('heading', { name })
  await expect(heading('Middle swipe')).toBeVisible()

  await swipeAcross(page, 'left') // the finger moves left: the older entry
  await expect(heading('Oldest swipe')).toBeVisible()
  await swipeAcross(page, 'left') // nothing older
  await expect(heading('Oldest swipe')).toBeVisible()
  await swipeAcross(page, 'right')
  await expect(heading('Middle swipe')).toBeVisible()
  await swipeAcross(page, 'right')
  await expect(heading('Newest swipe')).toBeVisible()
  await expect(page).toHaveURL(/\/entry\//)
  // Back still goes to the list (each swipe replaced the entry in history).
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(entriesPane(page).getByText('Newest swipe')).toBeVisible()
})
