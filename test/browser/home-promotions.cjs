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
      await page.addInitScript(origin => { window.SENZ_API_BASE_URL = origin; }, base);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base);
      assert.deepEqual(await page.locator('#primary-navigation a').allTextContents(), ['Marketplace','Work with SENZ','About','Contact']);
      if (width === 390 || width === 1440) {
        await page.locator('.product-intro').getByRole('link',{name:'Work with SENZ'}).click();
        await page.getByRole('heading',{level:1,name:'Work with SENZ'}).waitFor();
        await page.getByRole('link',{name:'Send a project inquiry'}).click();
        assert.equal(new URL(page.url()).pathname,'/contact.html');
        await page.goto(base);
      }
      const track = page.locator('#featured-services');
      const counter = page.locator('[data-promo-indicator]');
      const creator = page.getByRole('heading', { level: 2, name: 'Website rental for content creators' });
      assert.ok(await creator.isVisible());
      assert.equal(await counter.textContent(), '01');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const creatorLink = track.getByRole('link', { name: 'Explore creator website rental' });
      assert.equal(await creatorLink.getAttribute('href'), 'legit-official-site/#creator-websites');
      const box = await page.getByRole('link', { name: 'Browse Marketplace' }).boundingBox();
      assert.ok(box.y + box.height < 840, 'product CTA above fold');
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
      assert.ok(await pos.getByRole('link', {name:'See POS capabilities and limits'}).isVisible());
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
      await page.getByRole('link', {name: 'Explore creator website rental'}).click();
      assert.equal(new URL(page.url()).hash, '#creator-websites');
      const product = page.locator('#creator-websites');
      assert.match(await product.textContent(), /not instant booking/);
      await product.getByRole('link', { name: 'Request a creator website quote' }).click();
      assert.equal(await page.locator('[name=inquiryType]').inputValue(), 'Creator website rental');
      const form = page.locator('form[data-senz-form]');
      await form.locator('[name=name]').fill('Sample creator');
      await form.locator('[name=email]').fill('creator@example.test');
      await form.locator('[name=message]').fill('Please quote a portfolio for my artwork.');
      await form.locator('.inquiry-options summary').click();
      await form.locator('[name=timeline]').selectOption('Exploring only');
      await form.locator('[name=budget]').selectOption('Not sure yet');
      await form.locator('[name=privacyConsent]').check();
      await page.route('**/api/inquiries', route => route.fulfill({status:502, json:{ok:false}}));
      await page.getByRole('button', {name:'Request my quote'}).click();
      const status = form.locator('[role=status]');
      await status.locator('a[href="mailto:info.senz.pr@gmail.com?subject=SENZ%20inquiry"]').waitFor();
      assert.equal(await form.locator('[name=name]').inputValue(), 'Sample creator');
      await page.route('**/api/inquiries', route => route.fulfill({status:201, json:{ok:true,id:'LOCAL-QA'}}));
      await page.getByRole('button', {name:'Request my quote'}).click();
      await page.waitForFunction(() => document.querySelector('.form-status')?.textContent.includes('LOCAL-QA'));
      assert.match(await status.textContent(), /accepted for delivery/);
      await page.goto(base);
      await page.getByRole('link', {name:'Browse Marketplace'}).click();
      const offers = page.locator('.preview-products a strong');
      assert.deepEqual(await offers.allTextContents(), ['Booking Desk','QR Menu','Digital Catalog']);
      await page.locator('.preview-products a').first().click();
      assert.equal(new URL(page.url()).hash,'#booking-desk');
      if (process.env.SENZ_QA_SCREENS && [390,1440].includes(width)) {
        await page.evaluate(() => window.scrollTo(0,0));
        await page.screenshot({path:process.env.SENZ_QA_SCREENS + '/marketplace-' + width + '.png'});
      }
      assert.equal(await page.locator('.catalog-item').count(),13);
      assert.equal(await page.getByRole('link', {name:/buy now|checkout/i}).count(), 0);
      const desk = page.locator('#booking-desk');
      assert.match(await desk.innerText(), /Fictional inquiry/);
      if (process.env.SENZ_QA_SCREENS && width === 390) {
        await desk.screenshot({path:process.env.SENZ_QA_SCREENS + '/booking-desk-sample.png'});
      }
      await desk.getByRole('link',{name:'Ask about Booking Desk'}).click();
      await page.getByRole('heading',{name:'Ask about Booking Desk',exact:true}).waitFor();
      assert.equal(await form.locator('[name=inquiryType]').inputValue(), 'Booking Desk');
      if (process.env.SENZ_QA_SCREENS && width === 390) {
        await page.locator('#quote-request').screenshot({path:process.env.SENZ_QA_SCREENS + '/booking-desk-inquiry.png'});
      }
      const brief = 'Please explain how to organize event inquiries.';
      await form.locator('[name=name]').fill('Sample Visitor');
      await form.locator('[name=email]').fill('sample@example.test');
      await form.locator('[name=message]').fill(brief);
      await form.locator('[name=privacyConsent]').check();
      // Simulate an expired request without contacting a delivery provider.
      await page.evaluate(() => {
        const original = window.fetch;
        window.fetch = (url, options) => {
          if (options?.method !== 'POST') return original(url, options);
          window.testInquiryPosts = (window.testInquiryPosts || 0) + 1;
          return Promise.reject(new DOMException('Test timeout', 'AbortError'));
        };
      });
      await form.getByRole('button',{name:'Send inquiry'}).click();
      await page.getByText(/timed out before confirmation/).waitFor();
      await form.getByText('Review or copy my brief').click();
      const review = form.locator('.inquiry-review textarea');
      if (width === 390) {
        await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
        const issues = await page.evaluate(async () => (await axe.run('#quote-request', {
          runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa']
        })).violations.map(v => v.id));
        assert.deepEqual(issues, []);
      }
      assert.match(await review.inputValue(), /Topic: Booking Desk/);
      assert.ok((await review.inputValue()).includes(brief));
      await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:base});
      await form.getByRole('button',{name:'Copy brief'}).click();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()),await review.inputValue());
      assert.equal(await status.locator('a').getAttribute('href'),'mailto:info.senz.pr@gmail.com?subject=SENZ%20inquiry');
      assert.equal(await page.evaluate(() => window.testInquiryPosts),1);
      await page.goBack();
      const checkoutAttempts = [];
      await page.route('**/*', route => {
        const request = route.request();
        if (request.method() !== 'GET' || new URL(request.url()).origin !== base) {
          checkoutAttempts.push(request.url());
          return route.abort();
        }
        return route.continue();
      });
      await page.locator('.catalog-item').filter({hasText:'SENZ QR Menu'}).getByRole('link', {name:'See features'}).click();
      await page.getByRole('link', {name:'Request a Quote', exact:true}).click();
      await page.waitForFunction(() => document.querySelector('#product-request')?.dataset.senzBound === 'true');
      assert.equal(await page.locator('[name=productKey]').inputValue(), 'qr-menu');
      assert.match(await page.locator('#offer-summary').textContent(), /Request a Quote/);
      assert.deepEqual(checkoutAttempts, []);
      assert.deepEqual(errors, []);
      await page.close();
      console.log(`Promotion and detail route verified at ${width}px.`);
    }
    const noScript = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 840 } });
    await noScript.goto(base);
    assert.ok(await noScript.getByRole('heading', { level: 2, name: 'Website rental for content creators' }).isVisible());
    assert.equal(await noScript.locator('#featured-services article').count(), 4);
    await noScript.getByRole('link', { name: 'Explore creator website rental' }).click();
    assert.equal(new URL(noScript.url()).hash, '#creator-websites');
    console.log('Lead offer and detail link work without JavaScript.');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
