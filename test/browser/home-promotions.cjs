const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { server } = require('../../server.js');

(async () => {
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
    for (const width of [320, 390, 768, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 840 }, reducedMotion: 'reduce', hasTouch: width <= 390, isMobile: width <= 390 });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base);
      const track = page.locator('#featured-services');
      const counter = page.locator('[data-promo-indicator]');
      const creator = page.getByRole('heading', { level: 1, name: 'Website rental for content creators' });
      assert.ok(await creator.isVisible());
      assert.equal(await counter.textContent(), '01');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const quote = await track.getByRole('link', { name: 'Request a quote' }).first().getAttribute('href');
      assert.equal(new URL(quote).pathname, 'info.senz.pr@gmail.com');
      assert.equal(new URL(quote).searchParams.get('subject'), 'Creator website rental quote');
      const box = await track.getByRole('link', { name: 'Request a quote' }).first().boundingBox();
      assert.ok(box.y + box.height < 840, 'quote CTA above fold');
      if (process.env.SENZ_QA_SCREENS && [390, 1440].includes(width)) {
        fs.mkdirSync(process.env.SENZ_QA_SCREENS, { recursive: true });
        await page.screenshot({ path: `${process.env.SENZ_QA_SCREENS}/senz-home-${width}.png` });
      }
      await page.getByRole('button', { name: 'Next service' }).click();
      await page.waitForFunction(() => document.querySelector('[data-promo-indicator]').textContent === '02');
      const pos = track.locator('article').nth(1);
      assert.ok(await pos.getByRole('heading', {name: 'A POS setup for your business'}).isVisible());
      assert.match(await pos.textContent(), /Not available for purchase/);
      const posQuote = await pos.getByRole('link', {name: 'Request a quote'}).getAttribute('href');
      assert.equal(new URL(posQuote).pathname, 'info.senz.pr@gmail.com');
      assert.equal(new URL(posQuote).searchParams.get('subject'), 'POS and inventory inquiry');
      const detail = await pos.getByRole('link', {name: 'See POS capabilities and limits'}).getAttribute('href');
      const productResponse = await page.request.get(new URL(detail, base).href);
      assert.equal(productResponse.status(), 200);
      assert.match(await productResponse.text(), /does not issue official receipts/);
      assert.equal(await page.locator('#digital-solutions .home-featured-products a').first().getAttribute('href'), detail);
      await track.focus();
      await track.press('ArrowRight');
      await page.waitForFunction(() => document.querySelector('[data-promo-indicator]').textContent === '03');
      await track.press('ArrowRight');
      await page.waitForFunction(() => document.querySelector('[data-promo-indicator]').textContent === '04');
      assert.equal(await page.getByRole('button', { name: 'Next service' }).getAttribute('aria-disabled'), 'true');
      await track.press('ArrowLeft');
      await page.waitForFunction(() => document.querySelector('[data-promo-indicator]').textContent === '03');
      await track.press('ArrowLeft');
      await page.waitForFunction(() => document.querySelector('[data-promo-indicator]').textContent === '02');
      await page.getByRole('button', { name: 'Previous service' }).click();
      await page.waitForFunction(() => document.querySelector('[data-promo-indicator]').textContent === '01');
      if (width === 390) {
        const cdp = await page.context().newCDPSession(page);
        const bounds = await track.boundingBox();
        const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: points});
        const y = Math.round(bounds.y + 35);
        await touch('touchStart', [{x: 330, y}]);
        for (const x of [300, 275, 225, 175, 125, 70]) await touch('touchMove', [{x, y}]);
        await touch('touchEnd', []);
        await page.waitForFunction(() => document.querySelector('[data-promo-indicator]').textContent === '02');
        await page.getByRole('button', { name: 'Previous service' }).click();
        await page.waitForFunction(() => document.querySelector('[data-promo-indicator]').textContent === '01');
      }
      await page.getByRole('link', {name: 'See what’s included'}).click();
      assert.equal(new URL(page.url()).hash, '#creator-websites');
      const product = page.locator('#creator-websites');
      assert.match(await product.textContent(), /not instant booking/);
      assert.equal(await product.getByRole('link', { name: 'Request a creator website quote' }).getAttribute('href'), quote);
      assert.deepEqual(errors, []);
      await page.close();
      console.log(`Promotion and detail route verified at ${width}px.`);
    }
    const noScript = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 840 } });
    await noScript.goto(base);
    assert.ok(await noScript.getByRole('heading', { level: 1, name: 'Website rental for content creators' }).isVisible());
    assert.equal(await noScript.locator('#featured-services article').count(), 4);
    await noScript.getByRole('link', { name: 'See what’s included' }).click();
    assert.equal(new URL(noScript.url()).hash, '#creator-websites');
    console.log('Lead offer and detail link work without JavaScript.');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
