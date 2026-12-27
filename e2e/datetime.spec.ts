import type { Locator, Page } from '@playwright/test'
import { expect, isPhone, test } from './helpers/test.ts'
import { entriesPane, entryPane } from './helpers/ui.ts'

const DENVER = 'America/Denver'
// Noon in Denver on a day in 2026 (MDT, UTC-6, for the April dates used here).
const denverNoon = (month: number, day: number) => Date.UTC(2026, month - 1, day, 18)

async function openDateDialog(page: Page) {
  await entryPane(page)
    .getByRole('button', { name: /2026 ·/ })
    .click()
  return page.getByRole('dialog', { name: 'Date and time' })
}

test('changing the date moves the entry in the list', async ({ page, api, journal }) => {
  const { entry } = await api.createEntry({
    journalId: journal.id,
    bodyMd: '# Moving day',
    createdAt: denverNoon(4, 10),
    timezone: DENVER,
  })
  await api.createEntry({
    journalId: journal.id,
    bodyMd: '# Staying put',
    createdAt: denverNoon(4, 20),
    timezone: DENVER,
  })
  // Card titles, top to bottom.
  const order = () =>
    entriesPane(page)
      .getByRole('link', { name: /Moving day|Staying put/ })
      .evaluateAll((cards) => cards.map((c) => c.querySelector('p')?.textContent))

  await page.goto(`/j/${journal.id}`)
  await expect.poll(order).toEqual(['Staying put', 'Moving day'])

  await page.goto(`/j/${journal.id}/entry/${entry.id}/edit`)
  const dialog = await openDateDialog(page)
  await dialog.getByRole('button', { name: '2026-04-25' }).click()
  await dialog.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(entryPane(page).getByRole('article')).toContainText(/Apr(il)? 25, 2026/)

  await page.goto(`/j/${journal.id}`)
  await expect.poll(order).toEqual(['Moving day', 'Staying put'])
  // Same wall clock, new day.
  expect((await api.getEntry(entry.id)).entry.createdAt).toBe(denverNoon(4, 25))
})

test('changing only the timezone keeps the wall clock', async ({ page, api, journal }) => {
  const { entry } = await api.createEntry({
    journalId: journal.id,
    bodyMd: '# Jet lag',
    createdAt: denverNoon(4, 10),
    timezone: DENVER,
  })
  await page.goto(`/j/${journal.id}/entry/${entry.id}/edit`)
  const dialog = await openDateDialog(page)
  await dialog.getByRole('button', { name: `Timezone ${DENVER}` }).click()
  const zones = page.getByRole('dialog', { name: 'Timezone' })
  await zones.getByRole('searchbox', { name: 'Search timezones' }).fill('Tokyo')
  await zones.getByRole('button', { name: /^Asia\/Tokyo/ }).click()
  await expect(dialog.getByRole('button', { name: 'Timezone Asia/Tokyo' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Save' }).click()

  await expect(entryPane(page).getByRole('article')).toContainText('12:00 PM')
  const saved = (await api.getEntry(entry.id)).entry
  expect(saved.timezone).toBe('Asia/Tokyo')
  // Noon in Tokyo (UTC+9) on 10 April.
  expect(saved.createdAt).toBe(Date.UTC(2026, 3, 10, 3))
})

// On a touch screen the time field is a button that opens the wheels; with a mouse it is a text box
// with a clock button beside it.
async function openWheels(page: Page, phone: boolean) {
  const dialog = await openDateDialog(page)
  if (phone) await dialog.getByRole('button', { name: /\d:\d\d [AP]M/ }).click()
  else await dialog.getByRole('button', { name: 'Time wheels' }).click()
  return dialog
}
const shownTime = (dialog: Locator, phone: boolean) =>
  phone
    ? dialog.getByRole('button', { name: /\d:\d\d [AP]M/ })
    : dialog.getByRole('textbox', { name: 'Time' })

test('the time wheels: keys, a scroll and a tap all set what sits in the middle', async ({
  page,
  api,
  journal,
}, info) => {
  const phone = isPhone(info.project.name)
  const { entry } = await api.createEntry({
    journalId: journal.id,
    bodyMd: '# Wheel time',
    createdAt: denverNoon(4, 12),
    timezone: DENVER,
  })
  await page.goto(`/j/${journal.id}/entry/${entry.id}/edit`)
  const dialog = await openWheels(page, phone)
  const hour = dialog.getByRole('spinbutton', { name: 'Hour' })
  const minute = dialog.getByRole('spinbutton', { name: 'Minute' })
  const meridiem = dialog.getByRole('spinbutton', { name: 'AM or PM' })

  // Keys: Up steps one, PageUp five, Home goes to the first hour; they never wrap.
  await minute.focus()
  await page.keyboard.press('PageUp')
  await page.keyboard.press('ArrowUp')
  await expect(minute).toHaveAttribute('aria-valuetext', '06')
  await hour.focus()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowDown')
  await expect(hour).toHaveAttribute('aria-valuetext', '1')

  // A scroll: whatever row the wheel settles on is the value. The wheel must be at rest first:
  // jumping it from a script while it rolls makes Chrome overshoot, which a finger can't do.
  await expect.poll(() => minute.evaluate((el) => el.scrollTop)).toBe(6 * 40)
  await minute.evaluate((el) => el.scrollTo({ top: 30 * 40 }))
  await expect(minute).toHaveAttribute('aria-valuetext', '30')

  // A tap rolls the row into the middle, which then becomes the value.
  await meridiem.getByText('AM', { exact: true }).click()
  await expect(meridiem).toHaveAttribute('aria-valuetext', 'AM')
  const shown = shownTime(dialog, phone)
  if (phone) await expect(shown).toHaveAccessibleName(/1:30 AM/)
  else await expect(shown).toHaveValue('1:30 AM')

  await dialog.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(entryPane(page).getByRole('article')).toContainText('1:30 AM')
  // 1:30 AM in Denver (UTC-6) on 12 April.
  expect((await api.getEntry(entry.id)).entry.createdAt).toBe(Date.UTC(2026, 3, 12, 7, 30))
})

test('a wheel that stalls while it rolls does not stop on a passing row', async ({
  page,
  api,
  journal,
}, info) => {
  const { entry } = await api.createEntry({
    journalId: journal.id,
    bodyMd: '# Stalled wheel',
    createdAt: denverNoon(4, 13),
    timezone: DENVER,
  })
  await page.goto(`/j/${journal.id}/entry/${entry.id}/edit`)
  const dialog = await openWheels(page, isPhone(info.project.name))
  const hour = dialog.getByRole('spinbutton', { name: 'Hour' })
  // Hang the page for longer than a wheel's settle time, several times while it rolls.
  await hour.evaluate((el) => {
    let events = 0
    el.addEventListener('scroll', () => {
      if (++events % 2 || events > 10) return
      const end = performance.now() + 160
      while (performance.now() < end);
    })
  })
  await hour.focus()
  await page.keyboard.press('Home') // from 12 to 1, eleven rows away
  await expect.poll(() => hour.evaluate((el) => el.scrollTop)).toBe(0)
  await page.waitForTimeout(300) // longer than the settle time, so a late pick would show
  await expect(hour).toHaveAttribute('aria-valuetext', '1')
})

test('with a mouse: drag a wheel, or type a time', async ({ page, api, journal }, info) => {
  test.skip(isPhone(info.project.name), 'a touch screen has no text box and drags natively')
  const { entry } = await api.createEntry({
    journalId: journal.id,
    bodyMd: '# Typed time',
    createdAt: denverNoon(4, 14),
    timezone: DENVER,
  })
  await page.goto(`/j/${journal.id}/entry/${entry.id}/edit`)
  const dialog = await openWheels(page, false)
  const field = dialog.getByRole('textbox', { name: 'Time' })
  const minute = dialog.getByRole('spinbutton', { name: 'Minute' })

  // Dragging up by three rows (40px each) moves the minute from 00 to 03.
  const box = (await minute.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let step = 1; step <= 6; step++) await page.mouse.move(x, y - step * 20)
  await page.mouse.up()
  await expect(minute).toHaveAttribute('aria-valuetext', '03')
  await expect(field).toHaveValue('12:03 PM')

  // A scroll-wheel notch (100px) moves one row, not the two or three it would scroll natively.
  // Chromium now and then never delivers the first one to the page, so that one may be sent again.
  await expect(async () => {
    await page.mouse.wheel(0, 100)
    await expect(minute).toHaveAttribute('aria-valuetext', '04', { timeout: 1500 })
  }).toPass({ timeout: 6000 })
  await page.mouse.wheel(0, 100)
  await page.mouse.wheel(0, 100)
  await expect(minute).toHaveAttribute('aria-valuetext', '06')
  await page.mouse.wheel(0, -100)
  await expect(minute).toHaveAttribute('aria-valuetext', '05')
  await expect(field).toHaveValue('12:05 PM')

  // Typing: Enter applies it (and doesn't submit the editor); no AM/PM keeps the half shown.
  await field.click()
  await field.fill('4:45')
  await page.keyboard.press('Enter')
  await expect(field).toHaveValue('4:45 PM')
  await expect(minute).toHaveAttribute('aria-valuetext', '45')
  // Something that isn't a time puts the old one back.
  await field.fill('teatime')
  await page.keyboard.press('Tab')
  await expect(field).toHaveValue('4:45 PM')
  await field.fill('9:05a')
  await page.keyboard.press('Enter')
  await expect(field).toHaveValue('9:05 AM')

  await dialog.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(entryPane(page).getByRole('article')).toContainText('9:05 AM')
  expect((await api.getEntry(entry.id)).entry.createdAt).toBe(Date.UTC(2026, 3, 14, 15, 5))
})
