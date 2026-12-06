const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { server } = require('../../server.js');

const tools = new Map([
  ['extra-work', 'print'],
  ['supplier-bill', 'csv'],
  ['cod-payout', 'csv'],
  ['bid-readiness', 'print'],
  ['parts-request', 'print'],
  ['warranty-checklist', 'print'],
  ['rental-turnover', 'print'],
  ['catalog-cleaner', 'csv'],
  ['lease-calendar', 'ics'],
  ['surplus-equipment', 'print']
]);

const sampleEvidence = {
  'extra-work': /Two additional storage cabinets/,
  'supplier-bill': /Billed quantity differs from receipt/,
  'cod-payout': /Net payout differs from expected/,
  'bid-readiness': /Technical specifications/,
  'parts-request': /MODEL-A27/,
  'warranty-checklist': /Proof of purchase/,
  'rental-turnover': /Small mark near the sink/,
  'catalog-cleaner': /Widget, Blue/,
  'lease-calendar': /Sample renewal notice due/,
  'surplus-equipment': /Stainless worktable/
};

const chromePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.CHROMIUM_EXECUTABLE_PATH;

async function checkWidth(page, label) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: horizontal overflow`);
}

async function verifyDownload(page, button, format, id) {
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  assert.equal(await download.failure(), null, `${id}: download succeeds`);
  assert.equal(path.extname(download.suggestedFilename()), `.${format}`, `${id}: expected export extension`);
  const body = (await fs.readFile(await download.path(), 'utf8')).replace(/^\uFEFF/, '');
  if (format === 'csv') {
    const lines = body.trim().split(/\r?\n/);
    assert.ok(lines.length >= 2 && lines[0].includes(','), `${id}: has a header and data rows`);
    assert.ok(lines.slice(1).some(line => /[\p{L}\p{N}]/u.test(line)), `${id}: data rows are not empty`);
  } else {
    assert.match(body, /^BEGIN:VCALENDAR\r?\n/, `${id}: valid calendar header`);
    assert.match(body, /\bVERSION:2\.0\r?\n/, `${id}: calendar version`);
    assert.match(body, /\bBEGIN:VEVENT\r?\n/, `${id}: has an event`);
    assert.match(body, /^DTSTART;VALUE=DATE:\d{8}\r?$/m, `${id}: event is an all-day date`);
    assert.match(body, /\bEND:VCALENDAR(?:\r?\n)?$/, `${id}: calendar has a closing marker`);
  }
  return body;
}

async function verifyCodUpload(page, base) {
  await page.goto(`${base}/free-tools.html#cod-payout`);
  const orders = page.locator('#tool-cod-payout-orders-file');
  const payouts = page.locator('#tool-cod-payout-payouts-file');
  await orders.waitFor({ state: 'visible' });
  assert.equal(await orders.count(), 1, 'COD orders CSV upload is available');
  assert.equal(await payouts.count(), 1, 'COD payouts CSV upload is available');
  const csv = (name, contents) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(contents) });
  await page.context().setOffline(true);
  try {
    await orders.setInputFiles(csv('orders.csv', '\uFEFFwaybill,amount\r\n0017,100.10\r\n0018,150.00\r\n'));
    await payouts.setInputFiles(csv('payouts.csv', 'waybill,amount\r\n0017,95.05\r\n0019,33.00\r\n'));
    await page.waitForFunction(() => (
      document.querySelector('#tool-cod-payout-orders').value.includes('0018') &&
      document.querySelector('#tool-cod-payout-payouts').value.includes('0019')
    ));
    await page.locator('button[data-tool-generate]').click();
    const result = page.locator('[data-tool-result]');
    await result.waitFor({ state: 'visible' });
    const body = await verifyDownload(page, result.locator('button[data-tool-download]'), 'csv', 'custom COD upload');
    assert.match(body, /^0017,100\.10,95\.05,-5\.05,/m, 'COD diff is exact and preserves leading zeros');
    assert.match(body, /^0018,150\.00,,,.*without a matching payout/m);
    assert.match(body, /^0019,,33\.00,,.*without a matching order/m);
  } finally {
    await page.context().setOffline(false);
  }
}

(async () => {
  let browser;
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const base = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ executablePath: chromePath || undefined });
    for (const width of [320, 390, 1440]) {
      const context = await browser.newContext({
        viewport: { width, height: 850 },
        isMobile: width < 500,
        hasTouch: width < 500,
        reducedMotion: 'reduce',
        acceptDownloads: true
      });
      context.setDefaultTimeout(9000);
      try {
        await context.addInitScript(() => {
          window.__senzPrintCalls = 0;
          window.print = () => { window.__senzPrintCalls += 1; };
        });
        const page = await context.newPage();
        const errors = [];
        const writes = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('request', request => {
          if (new URL(request.url()).origin === base && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
            writes.push(`${request.method()} ${request.url()}`);
          }
        });
        const response = await page.goto(`${base}/free-tools.html`);
        assert.equal(response.status(), 200);
        const links = page.locator('a[data-tool-link]');
        const workspace = page.locator('#tool-workspace');
        const heading = page.locator('#tool-heading');
        await links.first().waitFor({ state: 'visible' });
        assert.equal(await links.count(), 10, `${width}: lists ten tools`);
        assert.equal(await workspace.isVisible(), false, `${width}: initially shows the directory`);
        assert.deepEqual((await links.evaluateAll(items => items.map(item => item.hash.slice(1)))).sort(), [...tools.keys()].sort());
        await checkWidth(page, `${width}: directory`);

        const picked = width === 1440 ? [...tools] : [['extra-work', 'print'], ['cod-payout', 'csv'], ['lease-calendar', 'ics']];
        for (const [id, format] of picked) {
          const link = page.locator(`a[data-tool-link][href$="#${id}"]`);
          await link.click();
          assert.equal(new URL(page.url()).hash, `#${id}`);
          await workspace.waitFor({ state: 'visible' });
          await heading.waitFor({ state: 'visible' });
          assert.ok((await heading.textContent()).trim().length > 3, `${id}: named workspace`);
          await checkWidth(page, `${width}: ${id} workspace`);
          const result = workspace.locator('[data-tool-result]');
          assert.equal(await result.isVisible(), false, `${id}: no result before generation`);
          await workspace.locator('button[data-tool-sample]').click();
          await workspace.locator('button[data-tool-generate]').click();
          await result.waitFor({ state: 'visible' });
          assert.match(await result.innerText(), sampleEvidence[id], `${id}: generated the expected sample result`);
          await checkWidth(page, `${width}: ${id} result`);
          if (format === 'print') {
            const before = await page.evaluate(() => window.__senzPrintCalls);
            await result.locator('button[data-tool-print]').click();
            await page.waitForFunction(previous => window.__senzPrintCalls === previous + 1, before);
          } else {
            await verifyDownload(page, result.locator('button[data-tool-download]'), format, id);
          }
          await workspace.getByRole('link', { name: 'All free tools' }).click();
          await workspace.waitFor({ state: 'hidden' });
          await links.first().waitFor({ state: 'visible' });
        }

        await page.goto(`${base}/free-tools.html#extra-work`);
        await workspace.waitFor({ state: 'visible' });
        const directHeading = await heading.innerText();
        await page.reload();
        await workspace.waitFor({ state: 'visible' });
        assert.equal(await heading.innerText(), directHeading, `${width}: deep link survives reload`);
        if (width === 1440) await verifyCodUpload(page, base);
        assert.deepEqual(writes, [], `${width}: tools do not send records to the site`);
        assert.deepEqual(errors, [], `${width}: no page errors`);
        console.log(`SENZ Free Tools verified at ${width}px.`);
      } finally {
        await context.close();
      }
    }
    console.log('Ten no-account tools, sample workflows, CSV upload, print and downloads passed.');
  } finally {
    await browser?.close();
    if (server.listening) await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
