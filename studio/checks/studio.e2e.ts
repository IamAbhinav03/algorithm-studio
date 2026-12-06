import { expect, test } from '@playwright/test'

test('catalogue opens every lesson from the shared list', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.home-lesson-list a')).toHaveCount(8)
  await page.getByRole('link', { name: 'Browse lessons' }).click()
  const links = page.locator('.catalogue-open')
  await expect(links).toHaveCount(8)
  for (const href of await links.evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute('href')!))) {
    await page.goto(href)
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.getByText('Page not found.')).toHaveCount(0)
  }
})

test('merge can rewind and both comparison pairs agree on worked examples', async ({ page }) => {
  await page.goto('/lessons/merge-sort')
  const next = page.getByRole('button', { name: 'Next step', exact: true })
  await expect(next).toBeEnabled()
  await next.click()
  const slider = page.getByRole('slider', { name: 'Step' })
  await expect(slider).toHaveValue('1')
  await page.getByRole('button', { name: 'Previous step' }).click()
  await expect(slider).toHaveValue('0')

  await page.goto('/compare')
  await page.getByRole('button', { name: 'Run both' }).click()
  await expect(page.locator('.comparison-answer')).toHaveText(['2, 2, 4, 7', '2, 2, 4, 7'])
  await page.getByLabel('Problem').selectOption('pack')
  await page.getByRole('button', { name: 'Run both' }).click()
  await expect(page.locator('.comparison-answer')).toHaveText([/Value 7/, /Value 7/])
})

test('strategy result survives refresh and a different student cannot access it', async ({ page }) => {
  await page.goto('/challenges')
  await page.getByRole('link', { name: 'Open challenge' }).first().click()
  await expect(page.getByRole('heading', { name: 'Sort a small array' })).toBeVisible()
  await page.getByRole('button', { name: 'Submit answer' }).click()
  await expect(page.getByText('Local practice score: 100%')).toBeVisible()
  await page.getByRole('link', { name: 'Open saved result' }).click()
  await expect(page.getByRole('heading', { name: 'Score 100%' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Score 100%' })).toBeVisible()
  await page.getByLabel('Local test role').selectOption('student-2')
  await expect(page.getByRole('alert')).toHaveText('Attempt not found')
})

test('matrix, search and catalogue fit a 320px reduced-motion viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const route of ['/lessons', '/lessons/matrix-chain', '/lessons/fractional-knapsack', '/lessons/travelling-salesperson']) {
    await page.goto(route)
    await expect(page.locator('main h1')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  }
})

test('staff saves and publishes a challenge, and the student sees only the public case', async ({ page }) => {
  const title = 'Browser test ' + Date.now()
  await page.goto('/challenges')
  await page.getByLabel('Local test role').selectOption('professor')
  await page.getByRole('link', { name: 'Teaching' }).click()
  await page.getByLabel('Title').fill(title)
  await page.getByLabel('Instructions').fill('Sort the values in ascending order.')
  await page.getByLabel('Unsorted values').fill('3, 1')
  await page.getByLabel('Expected order').fill('1, 3')
  await page.getByRole('button', { name: 'Add case' }).click()
  const hidden = page.getByRole('group', { name: 'Case 2' })
  await hidden.getByLabel('Unsorted values').fill('498, 497')
  await hidden.getByLabel('Expected order').fill('497, 498')
  await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeEnabled()
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(page.getByText('Published revision 1.')).toBeVisible()

  await page.getByLabel('Local test role').selectOption('student')
  await page.getByRole('navigation', { name: 'Practice workspace' }).getByRole('link', { name: 'Challenges' }).click()
  await page.getByLabel('Search challenges').fill(title)
  await page.getByRole('link', { name: 'Open challenge' }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(page.getByText('[3, 1]')).toBeVisible()
  await expect(page.getByText('[498, 497]')).toHaveCount(0)
})
