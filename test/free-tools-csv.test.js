const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCsv, stringifyCsv, run, examples } = require('../components/free-tools-csv');

test('CSV reads BOM, quoted commas, escaped quotes, CRLF, multiline fields and leading-zero codes', () => {
  const csv = '\uFEFFsku,name,note\r\n0001,"Widget, Blue","first\r\nsecond ""call"""\r\n';
  const expected = [['sku', 'name', 'note'], ['0001', 'Widget, Blue', 'first\r\nsecond "call"']];
  assert.deepEqual(parseCsv(csv), expected);
  assert.deepEqual(parseCsv(stringifyCsv(expected)), expected);
  assert.throws(() => parseCsv('code,note\n001,"Not closed'), /Close the quoted field/);
  assert.throws(() => parseCsv('code,note\n001,"Malformed"rest'), /quotation marks/);
  assert.throws(() => parseCsv(' \n'), /header row/);
});

test('downloaded text is escaped for CSV and formula-like text is neutralized', () => {
  const input = [['Code', 'Note', 'Amount'], ['001', '  =1+1', '-5.00'], ['002', '@SUM(1,2)', '+test']];
  assert.deepEqual(parseCsv(stringifyCsv(input)), [
    ['Code', 'Note', 'Amount'], ['001', "'  =1+1", '-5.00'], ['002', "'@SUM(1,2)", "'+test"]
  ]);
});

test('payout check shows exact cents and keeps unmatched and ambiguous waybills distinct', () => {
  const data = {
    orders: examples['cod-payout'].orders + '\n0010,0.30\n0011,0.30\n0011,1.00',
    payouts: examples['cod-payout'].payouts + '\n0010,0.10\n0011,0.30'
  };
  const result = run('cod-payout', data);
  assert.equal(result.rows.length, 5);
  assert.deepEqual(result.rows[0].slice(0, 4), ['0007', '100.00', '95.00', '-5.00']);
  assert.match(result.rows.find(row => row[0] === '0008')[4], /without a matching payout/);
  assert.match(result.rows.find(row => row[0] === '0009')[4], /without a matching order/);
  assert.equal(result.rows.find(row => row[0] === '0010')[3], '-0.20');
  assert.match(result.rows.find(row => row[0] === '0011')[4], /Repeated waybill/);
  assert.equal(result.rows.find(row => row[0] === '0011')[3], '');
  assert.match(result.rows.find(row => row[0] === '0011')[5], /Order 5, 6/);
  assert.deepEqual(run('cod-payout', { orders: 'waybill,amount\n0001,0.00', payouts: 'waybill,amount\n0001,0' }).rows, []);
});

test('supplier bill check preserves agreed and billed values, quantity differences, and repeated SKUs', () => {
  const result = run('supplier-bill', {
    ...examples['supplier-bill'],
    order: examples['supplier-bill'].order + '\n003,1,1.00\n003,1,1.00',
    invoice: examples['supplier-bill'].invoice + '\n003,1,1.00'
  });
  assert.equal(result.rows.length, 3);
  assert.deepEqual(result.rows[0].slice(0, 6), ['001', '12', '11', '12', '250.00', '250.00']);
  assert.match(result.rows[0][6], /Billed quantity differs/);
  assert.match(result.rows[1][6], /unit price differs/);
  assert.match(result.rows[2][6], /Repeated SKU/);
  assert.equal(result.rows[2][5], '');
});

test('catalog keeps all rows, unknown units, extra fields and repeated SKU evidence', () => {
  const result = run('catalog-cleaner', { catalog: examples['catalog-cleaner'].catalog + '\n003,Tool,,Another Co' });
  assert.deepEqual(result.columns, ['sku', 'name', 'unit', 'brand', 'review_flags']);
  assert.equal(result.rows.length, 4);
  assert.deepEqual(result.rows[0].slice(0, 4), ['001', 'Widget, Blue', 'pc', 'Sample Co']);
  assert.equal(result.rows[2][2], 'sack');
  assert.match(result.rows[2][4], /Unrecognized unit kept. Repeated SKU/);
  assert.match(result.rows[3][4], /Missing unit/);
  assert.deepEqual(parseCsv(stringifyCsv([result.columns, ...result.rows])), [result.columns, ...result.rows]);
});

test('malformed schemas and numbers are rejected with a source reference', () => {
  assert.throws(() => run('cod-payout', { orders: 'waybill,cod\n002,100.0', payouts: 'waybill,amount' }), /Orders CSV is missing amount/);
  assert.throws(() => run('cod-payout', { orders: 'waybill,amount\n002,100.001', payouts: 'waybill,amount' }), /Orders CSV, record 2 amount/);
  assert.throws(() => run('catalog-cleaner', { catalog: 'sku,name,unit\n001,Test,unit,extra' }), /record 2 has 4 columns/);
  assert.throws(() => run('catalog-cleaner', { catalog: 'sku,SKU,name,unit\n001,001,Test,unit' }), /unique/);
});
