'use strict';

const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../components/books-math.js');
const php = m.parseMoney;

test('peso text parses and serializes exact centavos, rejecting ambiguity and rounding', () => {
  assert.equal(php(''), null);
  assert.equal(php('  '), null);
  assert.equal(php(undefined), null);
  assert.equal(php('0'), 0);
  assert.equal(php('.05'), 5);
  assert.equal(php('₱ 5,000.05'), 500005);
  assert.equal(php('5000.1'), 500010);
  assert.equal(m.decimalMoney(-500005), '-5000.05');
  assert.equal(m.decimalMoney(0), '0.00');
  assert.equal(m.decimalMoney(null), '');
  assert.equal(m.formatMoney(-400000), '−₱4,000.00');
  assert.equal(m.formatMoney(0), '₱0.00');
  assert.equal(m.formatMoney(null), '—');
  for (const invalid of ['nan', '1,00', '0,000,5', '5 000', '5.555', '-5', '1e3', '5PHP', '₱', 'Infinity']) {
    assert.throws(() => php(invalid), /peso amount/);
  }
  assert.throws(() => php('99,999,999,999,999.99'), /too large/);
  assert.throws(() => m.compareCash({ opening: Number.MAX_SAFE_INTEGER, sold: 1 }), /too large/);
});

test('cash requires opening, gross sales, and count separately; explicitly checked zeros match', () => {
  const countBlank = m.compareCash({ opening: 0, sold: 0, counted: null, resolution: 'pending', note: 'Waiting for count' });
  assert.equal(countBlank.status, 'not_checked');
  assert.equal(countBlank.gap, null);
  assert.equal(countBlank.expected, 0);
  assert.equal(countBlank.compared, null);
  assert.equal(m.compareCash({ opening: null, sold: 0, counted: 0 }).status, 'not_checked');
  assert.equal(m.compareCash({ opening: 0, sold: null, counted: 0 }).status, 'not_checked');
  assert.equal(m.compareCash({ opening: 0, sold: 0, counted: 0 }).status, 'matched');
  assert.equal(m.compareDigital({ sold: 0, received: null }).status, 'not_checked');
  assert.equal(m.compareDigital({ sold: null, received: 0 }).status, 'not_checked');
  assert.equal(m.compareDigital({ sold: 0, received: 0 }).status, 'matched');
});

test('cash component movements are counted once, with separate net collections', () => {
  const cash = m.compareCash({
    opening: php('1000'), sold: php('3000'), counted: php('3400'), refunds: php('200'),
    expenses: php('300'), added: php('400'), removed: php('500')
  });
  assert.equal(cash.expected, php('3400'));
  assert.equal(cash.compared, php('3400'));
  assert.equal(cash.gap, 0);
  assert.equal(cash.received, php('3400'));
  assert.equal(cash.cashNetCollections, php('2800'));
  assert.equal(cash.expenses, php('300'));
});

test('required ₱5,000 wallet case keeps fees, comparable amount and actual cash distinct after late credit', () => {
  const salesDate = '2027-01-31';
  const credits = [
    { channel: 'gcash', salesDate, receiptDate: '2027-01-31', amount: php('4500'), fee: php('100') }
  ];
  let tracked = m.summarizeCredits({ channel: 'gcash', salesDate, credits });
  let result = m.compareDigital({ sold: php('5000'), ...tracked });
  assert.equal(result.sold, php('5000'));
  assert.equal(result.expected, php('5000'));
  assert.equal(result.compared, php('4600'));
  assert.equal(result.gap, -40000);
  assert.equal(result.status, 'difference');

  credits.push({ channel: 'gcash', salesDate, receiptDate: '2027-02-01', amount: php('400') });
  tracked = m.summarizeCredits({ channel: 'gcash', salesDate, credits });
  result = m.compareDigital({ sold: php('5000'), ...tracked });
  assert.equal(result.status, 'matched');
  assert.equal(result.sold, php('5000'));
  assert.equal(result.received, php('4900'));
  assert.equal(result.compared, php('5000'));
  assert.equal(result.gap, 0);
  assert.deepEqual(tracked.entries.map(e => e.receiptDate), ['2027-01-31', '2027-02-01']);
});

test('refund already netted and separately paid refund produce the same comparable amount', () => {
  const paidSale = { sold: php('5000'), refunds: php('500') };
  const inPayout = m.compareDigital({ ...paidSale, received: php('4500') });
  const anotherDebit = m.compareDigital({ ...paidSale, received: php('5000'), independentRefunds: php('500') });
  const splitDebit = m.compareDigital({ ...paidSale, received: php('4800'), independentRefunds: php('300') });
  for (const result of [inPayout, anotherDebit, splitDebit]) {
    assert.equal(result.status, 'matched');
    assert.equal(result.compared, php('4500'));
    assert.equal(result.expected, php('4500'));
  }
  assert.equal(anotherDebit.received, php('5000'));
  assert.equal(splitDebit.received, php('4800'));
  assert.throws(() => m.compareDigital({ ...paidSale, independentRefunds: php('600') }), /cannot exceed/);
});

test('pending and explained require a reason, preserve the signed gap, and never override matched or blank', () => {
  const input = { sold: php('100'), received: php('85') };
  for (const resolution of ['pending', 'explained']) {
    assert.equal(m.compareDigital({ ...input, resolution }).status, 'difference');
    assert.equal(m.compareDigital({ ...input, resolution, note: '  ' }).status, 'difference');
    let compared = m.compareDigital({ ...input, resolution, note: ' Owner confirmed ' });
    assert.equal(compared.status, resolution);
    assert.equal(compared.gap, -1500);
    assert.equal(compared.reason, 'Owner confirmed');
    compared = m.compareDigital({ ...input, resolution, note: 'Owner confirmed', received: php('100') });
    assert.equal(compared.status, 'matched');
    compared = m.compareDigital({ ...input, resolution, note: 'Owner confirmed', received: null });
    assert.equal(compared.status, 'not_checked');
  }
  assert.equal(m.compareDigital({ sold: php('100'), received: php('150') }).gap, 5000);
});

test('digital assignments do not guess receipts, include transfers, or add undocumented fees', () => {
  const salesDate = '2027-01-31';
  const receiptDate = '2027-02-01';
  const channel = 'maya';
  const tx = { salesDate, receiptDate, channel };
  const credits = [
    { ...tx, kind: 'owner_transfer', amount: php('400') },
    { ...tx, kind: 'top_up', amount: php('350') },
    { ...tx, kind: 'unrelated_deposit', amount: php('400') },
    { ...tx, kind: 'mixed_payout', amount: php('700') },
    { ...tx, salesDate: null, amount: php('600') },
    { ...tx, receiptDate: null, amount: php('400') },
    { ...tx, confirmed: false, amount: php('300') },
    { ...tx, channel: 'gcash', amount: php('125') },
    { ...tx, salesDate: '2027-02-01', amount: php('25') },
    { ...tx, amount: php('0'), fee: php('5'), feeDocumented: false },
    { ...tx, amount: php('100'), fee: php('2') }
  ];
  const summary = m.summarizeCredits({ salesDate, channel, credits });
  assert.equal(summary.received, php('100'));
  assert.equal(summary.fees, php('2'));
  assert.equal(summary.unassigned.length, 3);
  assert.equal(summary.entries.length, 2);
  assert.equal(m.summarizeCredits({ salesDate, channel, credits: [] }).received, null);
  assert.equal(m.summarizeCredits({ salesDate, channel, credits: [], checked: true }).received, 0);
  assert.throws(() => m.summarizeCredits({ salesDate, channel, credits: [{ ...tx, amount: null }] }), /required/);
});

test('Manila dates roll at 16:00 UTC and date parsing does not accept rollover', () => {
  assert.equal(m.businessDate(new Date('2027-01-31T15:59:59.999Z')), '2027-01-31');
  assert.equal(m.businessDate(new Date('2027-01-31T16:00:00.000Z')), '2027-02-01');
  assert.equal(m.validDate('2028-02-29'), true);
  for (const invalid of ['2027-02-29', '2100-02-29', '2027-04-31', '2027-2-01', '2027-13-01', '0000-01-01', '2027-01-01T00:00:00Z']) assert.equal(m.validDate(invalid), false);
  assert.throws(() => m.businessDate('bad date'), /valid time/);
});

test('browser and Node use the same public math contract without a dependency', () => {
  const browser = {};
  vm.runInNewContext(readFileSync(path.join(__dirname, '../components/books-math.js'), 'utf8'), browser);
  assert.equal(browser.SenzBooksMath.VERSION, m.VERSION);
  const inputs = { sold: 500000, received: 450000, fees: 10000 };
  assert.equal(JSON.stringify(browser.SenzBooksMath.compareDigital(inputs)), JSON.stringify(m.compareDigital(inputs)));
});
