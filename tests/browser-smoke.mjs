import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright'

const base = 'http://127.0.0.1:4173'
const name = process.argv[2] || 'chromium'
const engine = { chromium, firefox, webkit }[name]
assert.ok(engine, 'Unsupported browser: ' + name)
const browser = await engine.launch()
const context = await browser.newContext()
const requests = []
try {
  const page = await context.newPage()
  const sitemapResponse = await page.request.get(base + '/sitemap.xml')
  assert.ok(sitemapResponse.ok(), 'built sitemap must be served')
  const sitemapXml = await sitemapResponse.text()
  assert.equal((sitemapXml.match(/<loc>/g) || []).length, 18, 'built sitemap must contain all 18 URLs')
  assert.ok(sitemapXml.includes('https://getcountzy.com/meta-description-checker/'))
  await page.route('**/gtag/js**', async route => {
    requests.push(route.request().url())
    await route.abort()
  })
  await page.goto(base)
  const notice = page.getByRole('region', { name: 'Analytics privacy choices' })
  const settings = page.getByRole('button', { name: 'Privacy settings' })
  await notice.waitFor({ state: 'visible' })
  assert.equal(requests.length, 0, 'analytics must not load before consent')
  await page.getByRole('button', { name: 'Reject analytics' }).click()
  await settings.waitFor({ state: 'visible' })
  await page.reload()
  await settings.waitFor({ state: 'visible' })
  assert.equal(requests.length, 0, 'stored rejection must block analytics')
  await settings.click()
  await notice.waitFor({ state: 'visible' })
  await page.getByRole('button', { name: 'Accept analytics' }).click()
  await settings.waitFor({ state: 'visible' })
  assert.equal(requests.length, 1, 'acceptance should request analytics once')
  await context.addCookies([{ name: '_ga', value: 'test', url: base }, { name: 'countzy-test', value: 'keep', url: base }])
  await settings.click()
  await page.getByRole('button', { name: 'Reject analytics' }).click()
  await page.waitForFunction(() => localStorage.getItem('countzy-analytics-consent-v1') === 'rejected')
  await page.reload()
  await settings.waitFor({ state: 'visible' })
  assert.equal(requests.length, 1, 'withdrawal must block later analytics requests')
  const remainingCookies = await context.cookies(base)
  assert.equal(remainingCookies.some(cookie => cookie.name === '_ga'), false, 'withdrawal must clear GA cookie')
  assert.equal(remainingCookies.some(cookie => cookie.name === 'countzy-test'), true, 'unrelated cookies must remain')

  const editor = page.locator('#text')
  const words = page.locator('.t-words strong')
  await editor.fill('Hello Countzy world')
  await page.waitForFunction(() => document.querySelector('.t-words strong')?.textContent === '3')
  await page.locator('input[type=file]').setInputFiles({ name: 'sample.txt', mimeType: 'text/plain', buffer: Buffer.from('One two three four') })
  await page.waitForFunction(() => document.querySelector('#text')?.value === 'One two three four')
  await page.waitForFunction(() => document.querySelector('.t-words strong')?.textContent === '4')
  const theme = page.getByRole('button', { name: /Switch to .* theme/ })
  const before = await theme.getAttribute('data-mode')
  await theme.click()
  assert.notEqual(await theme.getAttribute('data-mode'), before)
  await page.reload()
  await page.waitForFunction(mode => document.querySelector('.theme-toggle')?.getAttribute('data-mode') !== mode, before)

  const mobile = await browser.newContext({ viewport: { width: 375, height: 812 }, ...(name === 'firefox' ? {} : { isMobile: true, hasTouch: true }) })
  try {
    const phone = await mobile.newPage()
    await phone.route('**/gtag/js**', route => route.abort())
    await phone.goto(base)
    await phone.locator('#text').waitFor({ state: 'visible' })
    const dimensions = await phone.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }))
    assert.ok(dimensions.content <= dimensions.viewport, 'mobile page must not overflow horizontally: ' + JSON.stringify(dimensions))
  } finally { await mobile.close() }
  console.log(name + ' smoke checks passed: consent, counter, text upload, theme and narrow viewport width.')
} finally {
  await context.close()
  await browser.close()
}
