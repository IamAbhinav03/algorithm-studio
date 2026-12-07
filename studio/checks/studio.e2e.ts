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
  await page.goto('/challenges/structured')
  await page.getByRole('link', { name: 'Open challenge' }).first().click()
  await expect(page.getByRole('heading', { name: 'Sort a small array' })).toBeVisible()
  await page.getByRole('button', { name: 'Run examples' }).click()
  await expect(page.getByRole('alert')).toContainText('Complete the return statement')
  const code = page.getByLabel('JavaScript comparison')
  await code.fill('function takeLeft(left, right) { return left < right; }')
  await page.getByRole('button', { name: 'Run examples' }).click()
  await expect(page.getByText('Equal values changed order.', { exact: false })).toBeVisible()
  await code.fill('function takeLeft(left, right) { return left <= right; }')
  await page.getByRole('button', { name: 'Run examples' }).click()
  await expect(page.getByText('Example 1 · Passed')).toBeVisible()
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
  await page.goto('/challenges/structured')
  await page.getByLabel('Local test role').selectOption('professor')
  await page.getByRole('link', { name: 'Teaching' }).click()
  await page.getByRole('link', { name: 'New challenge' }).click()
  await page.getByLabel('Challenge title').fill(title)
  await page.getByLabel('Instructions').fill('Sort the values in ascending order.')
  await page.getByLabel('Input values').first().fill('3, 1')
  await page.getByLabel('Expected sorted values').first().fill('1, 3')
  await page.getByRole('button', { name: '+ Add another case' }).click()
  const hidden = page.getByRole('group', { name: 'Hidden test 2' })
  await hidden.getByLabel('Input values').fill('498, 497')
  await hidden.getByLabel('Expected sorted values').fill('497, 498')
  await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(page.getByRole('heading', { name: 'Challenge draft' })).toBeVisible()
  await page.getByRole('link', { name: 'Review publication' }).click()
  await expect(page.getByRole('heading', { name: 'Review before publishing' })).toBeVisible()
  await page.getByRole('button', { name: 'Publish revision' }).click()
  await expect(page.getByText('Revision 1 is now published. Students will see this version.')).toBeVisible()

  await page.getByLabel('Local test role').selectOption('student')
  await page.getByRole('navigation', { name: 'Practice workspace' }).getByRole('link', { name: 'Comparison exercises', exact: true }).click()
  await page.getByLabel('Search challenges').fill(title)
  await page.getByRole('link', { name: 'Open challenge' }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(page.getByText('[3, 1]')).toBeVisible()
  await expect(page.getByText('[498, 497]')).toHaveCount(0)
})


test('every lesson has a guide and can expand its visualizer without losing its spot', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
  })
  for (const lesson of ['merge-sort', 'quicksort', 'activity-selection', 'knapsack-dp', 'knapsack-bnb', 'fractional-knapsack', 'matrix-chain', 'travelling-salesperson']) {
    await page.goto('/lessons/' + lesson)
    await expect(page.getByRole('article')).toBeVisible()
    const guide = page.getByRole('article')
    for (const name of ['The problem', 'Start with brute force', 'The proposed algorithm', 'Worked example', 'Why it works', 'Complexity analysis']) {
      await expect(guide.getByRole('heading', { name, exact: true })).toBeVisible()
    }
    await guide.getByText('Derive the time and space bounds', { exact: true }).click()
    await expect(guide.getByRole('heading', { name: 'Time proof', exact: true })).toBeVisible()
    await expect(guide.getByRole('heading', { name: 'Space proof', exact: true })).toBeVisible()
    const visualizer = page.locator('#lesson-visualizer')
    await expect(visualizer.getByRole('slider', { name: 'Step', exact: true })).toBeEnabled()
    await visualizer.getByRole('slider', { name: 'Step', exact: true }).press('ArrowRight')
    await expect(visualizer.getByRole('slider', { name: 'Step', exact: true })).toHaveValue('1')
    await page.getByRole('button', { name: 'Full screen', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(visualizer.getByRole('slider', { name: 'Step', exact: true })).toHaveValue('1')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Full screen', exact: true })).toBeFocused()
  }
})

test('redesigned workbenches show fractional, matrix, and search decisions from the trace', async ({ page }) => {
  await page.goto('/lessons/fractional-knapsack')
  const fraction = page.locator('#lesson-visualizer')
  const fractionStep = fraction.getByRole('slider', { name: 'Step' })
  await expect(fractionStep).toBeEnabled()
  await fractionStep.press('End')
  await expect(fraction.getByRole('heading', { name: 'Take part of C' })).toBeVisible()
  await expect(fraction.getByRole('row', { name: /C.+20 \/ 30.+Partial/ })).toBeVisible()

  await page.goto('/lessons/matrix-chain')
  const matrix = page.locator('#lesson-visualizer')
  const matrixStep = matrix.getByRole('slider', { name: 'Step' })
  await expect(matrixStep).toBeEnabled()
  await matrixStep.press('End')
  await expect(matrix.getByRole('cell', { name: '4,500', exact: true })).toBeVisible()
  await expect(matrix.locator('td[data-state="dependency"]')).toHaveCount(2)

  await page.goto('/lessons/travelling-salesperson')
  await expect(page.getByRole('heading', { name: 'Search tree' })).toBeVisible()
  await page.getByRole('button', { name: 'Collapse A', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Expand A', exact: true })).toBeVisible()
  await page.getByRole('combobox', { name: 'Display', exact: true }).selectOption('summary')
  await page.getByLabel('Node budget', { exact: true }).fill('1')
  await page.getByRole('button', { name: 'Run search' }).click()
  await expect(page.getByRole('heading', { name: 'Retained decisions' })).toBeVisible()
  await expect(page.getByText('Search stopped before optimality was proved:', { exact: false })).toBeVisible()
})

test('lesson questions explain answers and can be retried', async ({ page }) => {
  await page.goto('/lessons/merge-sort')
  await expect(page.getByRole('heading', { name: 'The problem' })).toBeVisible()
  await page.getByRole('link', { name: 'Practice questions' }).click()
  const questions = page.getByRole('region', { name: 'Practice questions' })
  await expect(questions.getByRole('group')).toHaveCount(4)
  const easy = questions.getByRole('group', { name: /Which array is already sorted/ })
  await easy.getByText('[3, 1]', { exact: true }).click()
  await questions.getByRole('button', { name: 'Check answer' }).first().click()
  await expect(questions.getByText(/Try again. Ascending/)).toBeVisible()
  await easy.getByText('[1, 1, 3]', { exact: true }).click()
  await questions.getByRole('button', { name: 'Check answer' }).first().click()
  await expect(questions.getByText('1 of 4 correct')).toBeVisible()
})

test('a learner can share progress and admins can see a TA/TF request reason', async ({ page }) => {
  await page.goto('/challenges')
  await page.getByLabel('Local test role').selectOption('student-2')
  await page.goto('/lessons/merge-sort')
  const mainNavigation = page.getByRole('navigation', { name: 'Main navigation' })
  await expect(mainNavigation.getByRole('link', { name: 'Challenges', exact: true })).toHaveAttribute('href', '/challenges')
  await expect(mainNavigation.getByRole('link', { name: 'My profile' })).toBeVisible()
  const accountActions = page.getByRole('navigation', { name: 'Account actions' })
  await expect(accountActions.getByRole('link', { name: 'Review TA/TF requests' })).toHaveCount(0)
  const questions = page.getByRole('region', { name: 'Practice questions' })
  await questions.getByText('[1, 1, 3]', { exact: true }).click()
  await Promise.all([
    page.waitForResponse(response => response.url().endsWith('/learning/merge-sort/answer') && response.ok()),
    questions.getByRole('button', { name: 'Check answer' }).first().click(),
  ])
  await page.setViewportSize({ width: 320, height: 800 })
  await accountActions.getByRole('link', { name: 'Request TA/TF access' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'TA/TF access' })).toBeFocused()
  await expect(page.getByText('Questions solved', { exact: true }).locator('..').getByText('1', { exact: true })).toBeVisible()
  await page.getByLabel('Public display name').fill('Studio learner')
  await page.getByLabel('Enable public profile').check()
  await page.getByRole('button', { name: 'Save sharing settings' }).click()
  await expect(page.getByRole('link', { name: 'Open public profile' })).toBeVisible()
  for (const [upper, lower] of [
    [page.getByLabel('Public display name'), page.getByLabel('Enable public profile')],
    [page.getByLabel('Enable public profile'), page.getByRole('button', { name: 'Save sharing settings' })],
    [page.getByLabel('Why would you like TA/TF access?'), page.getByRole('button', { name: 'Request TA/TF access' })],
  ]) {
    const upperBox = (await upper.boundingBox())!
    const lowerBox = (await lower.boundingBox())!
    expect(lowerBox.y - (upperBox.y + upperBox.height)).toBeGreaterThanOrEqual(12)
  }
  await page.getByLabel('Why would you like TA/TF access?').fill('I can help review student practice and run study sessions.')
  await page.getByRole('button', { name: 'Request TA/TF access' }).click()
  await expect(page.getByText('Latest request: pending')).toBeVisible()
  await page.getByRole('link', { name: 'Open public profile' }).click()
  await expect(page.getByRole('heading', { name: 'Studio learner' })).toBeVisible()
  await expect(page.getByText('I can help review student practice and run study sessions.')).toHaveCount(0)
  await page.goto('/challenges')
  await page.getByLabel('Local test role').selectOption('admin')
  await mainNavigation.getByRole('link', { name: 'Challenges', exact: true }).click()
  await expect(accountActions.getByRole('link', { name: 'Manage challenges' })).toHaveAttribute('href', '/practice/teaching/python')
  await expect(accountActions.getByRole('link', { name: 'Request TA/TF access' })).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await accountActions.getByRole('link', { name: 'Review TA/TF requests' }).click()
  await expect(page.getByText(/I can help review student practice and run study sessions/)).toBeVisible()
})

test('teacher publishes an I/O problem and a Python submission receives a grade', async ({ page }) => {
  test.skip(process.env.STUDIO_RUN_JUDGE_E2E !== 'true', 'Requires the isolated judge worker')
  await page.goto('/challenges')
  await page.getByLabel('Local test role').selectOption('professor')
  await page.getByRole('navigation', { name: 'Account actions' }).getByRole('link', { name: 'Manage challenges' }).click()
  await page.getByRole('link', { name: 'New Python challenge' }).click()
  await page.getByLabel('Title', { exact: true }).fill('Double the number')
  await page.getByLabel('Problem statement').fill('Read one whole number. Print twice its value.')
  const first = page.getByRole('group', { name: 'Case 1' })
  await first.getByLabel('Standard input').fill('3')
  await first.getByLabel('Expected output').fill('6')
  const hidden = page.getByRole('group', { name: 'Case 2' })
  await hidden.getByLabel('Standard input').fill('513')
  await hidden.getByLabel('Expected output').fill('1026')
  await page.getByRole('button', { name: 'Save draft' }).click()
  await page.getByRole('button', { name: 'Publish saved draft' }).click()
  await expect(page.getByText('Published revision 1.')).toBeVisible()
  const href = await page.getByRole('link', { name: 'Open published challenge' }).getAttribute('href')
  expect(href).toBeTruthy()
  await page.goto('/challenges')
  await page.getByLabel('Local test role').selectOption('student')
  await page.goto(href!)
  await expect(page.getByText('513', { exact: true })).toHaveCount(0)
  await page.getByLabel('Your solution').fill('print(2 * int(input()))')
  await page.getByRole('button', { name: 'Submit solution' }).click()
  await expect(page.getByText('Accepted · 100%', { exact: true })).toBeVisible({ timeout: 20000 })
})

test('the Python sample has a consistent contract and replaces the old sample link', async ({ page, request }) => {
  const catalogue = await request.get('/api/challenges', { headers: { 'X-Studio-Actor': 'student' } })
  const legacy = (await catalogue.json()).items.find((item: { sample?: boolean }) => item.sample)
  await page.goto('/challenges/' + legacy.id)
  await expect(page.getByRole('heading', { name: 'Merge two sorted lists' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Python 3.12' })).toBeVisible()
  await expect(page.getByText('1 2 2 6 7 9', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Your solution')).toHaveValue(/n, m = map/)

  if (process.env.STUDIO_RUN_JUDGE_E2E !== 'true') {
    await expect(page.getByText('Code execution is offline', { exact: false })).toBeVisible()
    return
  }

  await page.getByLabel('Your solution').fill('for _ in range(6): input()')
  await page.getByRole('button', { name: 'Run examples' }).click()
  await expect(page.getByRole('heading', { name: 'Example 1 · Input ended early (EOFError)' })).toBeVisible({ timeout: 25000 })
  await expect(page.getByText('Check for repeated input-reading blocks.', { exact: false })).toBeVisible()

  await page.getByLabel('Your solution').fill([
    'import sys',
    'from heapq import merge',
    'lines = sys.stdin.read().splitlines()',
    'print(*merge(map(int, lines[1].split()), map(int, lines[2].split())))',
  ].join('\n'))
  await page.getByRole('button', { name: 'Run examples' }).click()
  await expect(page.getByRole('heading', { name: 'Example 2 · Accepted' })).toBeVisible({ timeout: 25000 })
  await expect(page.getByText('Recent submissions')).toHaveCount(0)
  await page.getByRole('button', { name: 'Submit solution' }).click()
  await expect(page.getByText('Accepted · 100%', { exact: true })).toBeVisible({ timeout: 25000 })
})

test('signed-out visitors cannot open challenges from navigation or direct links', async ({ page }) => {
  await page.route('**/api/auth/methods', route => route.fulfill({ json: { google: true, fixtures: false, test_login: false } }))
  await page.goto('/')
  await expect(page.getByRole('link', { name: /^(Challenges|Try a challenge)$/ })).toHaveCount(0)
  await page.goto('/challenges/1')
  await expect(page.getByRole('link', { name: 'Sign in to view challenges' })).toHaveAttribute('href', '/sign-in?next=%2Fchallenges%2F1')
  await expect(page.getByRole('heading', { name: 'Sort a small array' })).toHaveCount(0)
})

test('text-based visualizers reject malformed and oversized runs then recover at the supported limit', async ({ page }) => {
  const cases = [
    ['/lessons/merge-sort', 'Your list', 'Run this list', '1,,2', '9999, 2', '999, -999, 0, 2, -2, 2, 3, 4, 5, 6, 7, 8'],
    ['/lessons/quicksort', 'Your list', 'Run', 'a, 2', '1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13', '999, -999, 0, 2, -2, 2, 3, 4, 5, 6, 7, 8'],
    ['/lessons/activity-selection', 'Bookings (start–finish)', 'Run', '5-1', '2-25', '0-3, 3-6, 6-9, 9-12, 12-15, 15-18, 18-21, 21-24'],
    ['/lessons/matrix-chain', 'Matrix dimensions', 'Run dimensions', '2, 1.5', '1001, 1000', '1000,1000,1000,1000,1000,1000,1000,1000,1000'],
  ]

  for (const [route, label, button, malformed, tooLarge, limit] of cases) {
    await page.goto(route)
    const field = page.getByLabel(label, { exact: true })
    const run = page.getByRole('button', { name: button, exact: true })
    for (const invalid of ['', malformed, tooLarge]) {
      await field.fill(invalid)
      await run.click()
      await expect(page.getByRole('alert')).toBeVisible()
    }
    await field.fill(limit)
    await run.click()
    await expect(page.getByRole('alert')).toHaveCount(0)
    const step = page.getByRole('slider', { name: 'Step', exact: true })
    await expect(step).toBeEnabled()
    await step.press('End')
    await expect.poll(async () => Number(await step.inputValue())).toBeGreaterThan(0)
    await step.press('Home')
    await expect(step).toHaveValue('0')
  }
})

test('0/1 knapsack rejects fractions and out-of-range edits while preserving the last valid replay', async ({ page }) => {
  await page.goto('/lessons/knapsack-dp')
  const capacity = page.getByLabel('Bag capacity')
  const weight = page.getByRole('group', { name: 'Item A' }).getByLabel('Weight')
  const value = page.getByRole('group', { name: 'Item A' }).getByLabel('Value')
  const slider = page.getByRole('slider', { name: 'Step', exact: true })
  await expect(slider).toBeEnabled()
  await slider.press('End')
  await expect(page.getByRole('heading', { name: 'Best value: 7' })).toBeVisible()

  await weight.fill('1.5')
  await capacity.fill('99')
  await value.fill('')
  for (const input of [weight, capacity, value]) await expect(input).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByRole('alert')).toContainText('Showing the last valid table')
  await expect(page.getByRole('heading', { name: 'Best value: 7' })).toBeVisible()

  await weight.fill('2')
  await value.fill('3')
  await capacity.fill('12')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(slider).toBeEnabled()
  await slider.press('End')
  await expect(page.getByRole('heading', { name: 'Best value: 12' })).toBeVisible()

  await capacity.fill('')
  await capacity.fill('12')
  await expect(slider).toBeEnabled()
  await slider.press('End')
  await expect(page.getByRole('heading', { name: 'Best value: 12' })).toBeVisible()
})

test('numeric visualizers constrain invalid values and handle zero capacity and large search matrices', async ({ page }) => {
  await page.goto('/lessons/fractional-knapsack')
  const weight = page.getByRole('group', { name: 'Item 1' }).getByLabel('Weight')
  const fractionalRun = page.getByRole('button', { name: 'Run these items' })
  await weight.fill('0')
  await fractionalRun.click()
  await expect(weight).toBeFocused()
  await weight.fill('10000')
  await page.getByLabel('Capacity', { exact: true }).fill('0')
  await fractionalRun.click()
  await page.getByRole('slider', { name: 'Step', exact: true }).press('End')
  await expect(page.getByRole('heading', { name: 'No room for A' })).toBeVisible()

  await page.goto('/lessons/knapsack-bnb')
  const packingRun = page.getByRole('button', { name: 'Run search' })
  const budget = page.getByLabel('Node budget')
  await budget.fill('5001')
  await expect(packingRun).toBeDisabled()
  await budget.fill('5000')
  await page.getByLabel('Capacity', { exact: true }).fill('0')
  await packingRun.click()
  await expect(page.getByRole('heading', { name: 'Value 0 · Empty bag' })).toBeVisible()

  await page.goto('/lessons/travelling-salesperson')
  const routeRun = page.getByRole('button', { name: 'Run search' })
  await page.getByLabel('Number of cities').selectOption('9')
  await page.getByLabel('A to B', { exact: true }).fill('1000001')
  await expect(routeRun).toBeDisabled()
  await page.getByLabel('A to B', { exact: true }).fill('1000000')
  await expect(routeRun).toBeDisabled()
  await page.getByLabel('B to A', { exact: true }).fill('1000000')
  await page.getByRole('combobox', { name: 'Display', exact: true }).selectOption('summary')
  await routeRun.click()
  await expect(page.getByRole('heading', { name: 'Retained decisions' })).toBeVisible()
})

test('a cancelled partial merge trace never offers a Sorted result', async ({ page }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker
    window.Worker = class InitialFrameOnlyWorker extends NativeWorker {
      set onmessage(listener: Worker['onmessage']) {
        super.onmessage = event => {
          if (event.data.initial) {
            document.documentElement.dataset.auditInitialFrame = 'received'
            listener?.call(this, event)
          }
        }
      }
    }
  })
  await page.goto('/lessons/merge-sort')
  await expect(page.locator('html')).toHaveAttribute('data-audit-initial-frame', 'received')
  await expect(page.getByText('Preparing run', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel run' }).click()
  await expect(page.getByRole('button', { name: 'Sorted', exact: false })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeDisabled()
  await expect(page.getByRole('slider', { name: 'Step', exact: true })).toBeDisabled()
})
