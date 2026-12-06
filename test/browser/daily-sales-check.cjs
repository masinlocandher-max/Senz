const test = require('node:assert/strict');
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { server } = require('../../server.js');

const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const path = '/tools/daily-sales-check/';

async function run() {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
  try {
    for (const width of [320, 390, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 850 }, isMobile: width < 600, hasTouch: width < 600 });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (message.type() === 'error' && !message.text().includes('favicon')) errors.push(message.text());
      });
      await page.goto(base + '/free-tools.html');
      await page.getByRole('link', { name: /Daily Sales Check/ }).click();
      await page.waitForURL(base + path);
      await page.waitForLoadState('networkidle');
      test.equal(await page.getByRole('heading', { level: 1 }).innerText(), 'Daily Sales Check');
      test.equal(await page.locator('#sales-pilot-link').getAttribute('href'), 'http://127.0.0.1:4301/books');
      test.equal(await page.locator('#sales-channels fieldset').count(), 4);
      test.equal(await page.locator('#daily-sales-form [name]').count(), 0, 'amounts and notes cannot become form parameters');
      const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
      test.match(policy, /connect-src 'none'/);
      test.match(policy, /form-action 'none'/);
      const requests = [];
      page.on('request', request => requests.push({ url: request.url(), method: request.method() }));
      await context.setOffline(true);

      const getRow = id => page.locator('[data-result="' + id + '"]');
      const status = id => getRow(id).getAttribute('data-status');
      const read = (id, value) => getRow(id).locator('[data-value="' + value + '"]').innerText();
      const fill = (id, field, value) => page.locator('#sales-' + id + '-' + field).fill(value);
      const options = id => page.locator('[data-channel="' + id + '"] summary').click();
      const check = () => page.getByRole('button', { name: 'Check my totals' }).click();

      await check();
      test.equal(await status('cash'), 'not_checked');
      test.equal(await status('gcash'), 'not_checked');
      await fill('cash', 'sold', '0');
      await fill('cash', 'opening', '0');
      await check();
      test.equal(await status('cash'), 'not_checked', 'blank counted drawer is not zero');
      await fill('cash', 'counted', '0');
      await check();
      test.equal(await status('cash'), 'matched', 'explicit zeros may match');

      await page.getByRole('button', { name: 'Try a sample' }).click();
      test.match(await page.locator('#sales-mode').innerText(), /Sample totals only/i);
      test.equal(await status('cash'), 'matched', 'opening cash, expenses and refunds are counted once');
      test.equal(await read('cash', 'expected'), '₱3,250.00');
      test.equal(await status('gcash'), 'difference');
      test.equal(await read('gcash', 'gap'), '₱400.00');
      await fill('gcash', 'received', '4900');
      await check();
      test.equal(await status('gcash'), 'matched');
      test.equal(await read('gcash', 'sold'), '₱5,000.00');
      test.equal(await read('gcash', 'received'), '₱4,900.00');

      await page.getByRole('button', { name: 'Clear all' }).click();
      test.equal(await page.locator('#sales-result-body').isVisible(), false);
      test.equal(await page.locator('#sales-mode').isVisible(), false);
      test.equal(await page.locator('#sales-gcash-sold').inputValue(), '', 'all sample fields are cleared');
      test.equal(await page.locator('#sales-gcash-fees').inputValue(), '');

      await options('gcash');
      await fill('gcash', 'sold', '5000');
      await fill('gcash', 'received', '4500');
      await fill('gcash', 'refunds', '500');
      await check();
      test.equal(await status('gcash'), 'matched', 'refund already included in the credit is not subtracted again');
      await fill('gcash', 'received', '5000');
      await fill('gcash', 'independentRefunds', '500');
      await check();
      test.equal(await status('gcash'), 'matched', 'an independently paid refund adjusts the comparison only');
      test.equal(await read('gcash', 'received'), '₱5,000.00');

      await fill('gcash', 'independentRefunds', '0');
      await fill('gcash', 'received', '4400');
      const followup = page.locator('#sales-gcash-resolution');
      await followup.selectOption('pending');
      await fill('gcash', 'note', 'Check payout on the next business day');
      await check();
      test.equal(await status('gcash'), 'pending');
      test.equal(await read('gcash', 'gap'), '₱100.00');
      await followup.selectOption('explained');
      await check();
      test.equal(await status('gcash'), 'explained');
      test.equal(await read('gcash', 'gap'), '₱100.00', 'an explanation does not zero the difference');

      if (width === 390) {
        await page.evaluate(axeSource);
        const violations = await page.evaluate(async () => (await axe.run('#main-content', {
          runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
        })).violations.map(result => ({ id: result.id, nodes: result.nodes.map(node => node.target) })));
        test.deepEqual(violations, []);
      }
      test.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0, 'amounts are not persisted');
      test.deepEqual(requests, [], 'neither sample nor real values or notes send any request');
      test.equal(page.url(), base + path, 'query and fragment remain unchanged');
      test.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
      test.deepEqual(errors, []);
      console.log('Daily Sales Check at ' + width + 'px: sample, exact money, all five states, clear, local pilot link, zero network.');
      await context.close();
    }
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
