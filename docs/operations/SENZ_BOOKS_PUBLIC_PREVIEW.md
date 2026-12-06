# SENZ Books public preview

Public source: `masinlocandher-max/Senz`
Review branch: `codex/senz-books-public`
Preview route: `/tools/daily-sales-check/`

## Start locally

With Node.js 22 or newer, run these commands from the Senz checkout:

```sh
npm ci
node -e "require('./server').server.listen(4300, '127.0.0.1', () => console.log('http://127.0.0.1:4300/tools/daily-sales-check/'))"
```

The pilot link points to the local SENZ App on port 4301 when the public preview is opened on loopback. Open the private app in a separate local process. The public build points to `https://app.senzpr.com/books` without implying that the pilot is publicly available. No amounts or notes are forwarded by that link.

## Check

```sh
npm run check
npm test
npm run build:products
npx playwright install chromium
node test/browser/daily-sales-check.cjs
```

If Chromium is supplied by the environment, set `CHROMIUM_EXECUTABLE_PATH` to its executable instead of installing Playwright's bundled browser. This test uses 320px, 390px and desktop viewports, disables the network after initial page load, and verifies that amount entry, the sample, checking, and clearing issue no requests or storage writes. The page enforces `connect-src 'none'` and `form-action 'none'`. No production deploy is needed for this review.

The file `components/books-math.js` is the exact shared SENZ Books calculation contract used by the private pilot. Keep the public and private copies byte-identical when changing a calculation rule. This preview has no database migration, login, analytics, or provider integration. The calculator only checks amounts entered by the owner.
