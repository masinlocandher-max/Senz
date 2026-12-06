/* SENZ Books calculation contract v1. Shared verbatim by the public browser tool and private Node app. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SenzBooksMath = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const VERSION = 1;
  const CHANNELS = Object.freeze(['cash', 'gcash', 'maya', 'bank_transfer']);
  const MAX = BigInt(Number.MAX_SAFE_INTEGER);
  const manilaDateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit'
  });

  function blank(value) {
    return value == null || (typeof value === 'string' && value.trim() === '');
  }

  function overflow(label) {
    return new RangeError(label + ' is too large.');
  }

  // Peso text in, integer centavos out. No float parsing, exponent notation or rounding.
  function parseMoney(value, label = 'Amount') {
    if (blank(value)) return null;
    if (typeof value !== 'string' && typeof value !== 'number') throw new TypeError(label + ' must be an amount in pesos.');
    const text = String(value).trim().replace(/^₱\s*/, '');
    if (text.length > 50 || !/^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?|\.\d{1,2})$/.test(text)) {
      throw new TypeError(label + ' must be a nonnegative peso amount with at most two decimal places.');
    }
    const [integer, decimal = ''] = text.replace(/,/g, '').split('.');
    const total = BigInt(integer || '0') * 100n + BigInt(decimal.padEnd(2, '0'));
    if (total > MAX) throw overflow(label);
    return Number(total);
  }

  function amount(value, label, optional = false) {
    if (blank(value)) return optional ? 0 : null;
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new TypeError(label + ' must be a nonnegative amount in centavos.');
    }
    return value === 0 ? 0 : value;
  }

  function signedSum(label, ...values) {
    const result = values.reduce((sum, v) => sum + BigInt(v), 0n);
    if (result > MAX || result < -MAX) throw overflow(label);
    return Number(result);
  }

  function decimalMoney(value) {
    if (value == null) return '';
    if (!Number.isSafeInteger(value)) throw new TypeError('Amounts must be integer centavos.');
    const integer = (BigInt(value) < 0n ? -BigInt(value) : BigInt(value));
    const whole = (integer / 100n).toString();
    const fraction = (integer % 100n).toString().padStart(2, '0');
    return (value < 0 ? '-' : '') + whole + '.' + fraction;
  }

  function formatMoney(value) {
    if (value == null) return '—';
    const [whole, fraction] = decimalMoney(value).replace(/^-/, '').split('.');
    return (value < 0 ? '−' : '') + '₱' + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + fraction;
  }

  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y,m,d] = value.split('-').map(Number);
    if (y < 1 || m < 1 || m > 12 || d < 1) return false;
    const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    return d <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  }

  function businessDate(now = new Date()) {
    const date = now instanceof Date ? now : new Date(now);
    if (!Number.isFinite(date.getTime())) throw new TypeError('A valid time is required.');
    const parts = Object.fromEntries(manilaDateFormatter.formatToParts(date).map(part => [part.type, part.value]));
    return parts.year.padStart(4, '0') + '-' + parts.month + '-' + parts.day;
  }

  function compare(expected, compared, resolution, note) {
    const reason = typeof note === 'string' ? note.trim() : '';
    const gap = expected == null || compared == null ? null : signedSum('Difference', compared, -expected);
    let status = 'not_checked';
    if (gap === 0) status = 'matched';
    else if (gap != null) {
      if (reason && resolution === 'pending') status = 'pending';
      else if (reason && resolution === 'explained') status = 'explained';
      else status = 'difference';
    }
    return { status, expected, compared, gap, reason };
  }

  function compareCash(input = {}) {
    const opening = amount(input.opening, 'Opening cash');
    const sold = amount(input.sold, 'Cash sales');
    const counted = amount(input.counted, 'Counted drawer');
    const refunds = amount(input.refunds, 'Cash refunds', true);
    const expenses = amount(input.expenses, 'Cash expenses', true);
    const added = amount(input.added, 'Other cash added', true);
    const removed = amount(input.removed, 'Other cash removed', true);
    const expected = opening == null || sold == null ? null :
      signedSum('Expected drawer', opening, sold, -refunds, -expenses, added, -removed);
    // Exclude float/expenses/non-sales movements from the observed drawer to isolate net cash collected.
    const cashNetCollections = opening == null || counted == null ? null :
      signedSum('Net cash collected', counted, -opening, expenses, -added, removed);
    return {
      ...compare(expected, counted, input.resolution, input.note),
      sold, counted, received: counted, fees: 0, refunds, expenses, cashNetCollections
    };
  }

  function compareDigital(input = {}) {
    const sold = amount(input.sold, 'Digital sales');
    const refunds = amount(input.refunds, 'Customer refunds', true);
    const independentRefunds = amount(input.independentRefunds, 'Refunds paid separately', true);
    const received = amount(input.received, 'Actual customer credits');
    // Caller only supplies fees they confirmed were withheld from these customer credits.
    const fees = amount(input.fees, 'Documented withheld fees', true);
    if (independentRefunds > refunds) {
      throw new RangeError('Refunds paid separately cannot exceed total recorded refunds.');
    }
    const expected = sold == null ? null : signedSum('Expected digital collection', sold, -refunds);
    // An itemized independent debit changes the comparable amount, not the actual receipt record.
    // Never subtract refunds already deducted from the provider credit a second time.
    const compared = received == null ? null : signedSum('Comparable digital collection', received, -independentRefunds, fees);
    return {
      ...compare(expected, compared, input.resolution, input.note),
      sold, received, fees, refunds, independentRefunds
    };
  }

  function summarizeCredits(input = {}) {
    const { salesDate, channel, credits = [], checked = false } = input;
    if (!validDate(salesDate) || !CHANNELS.includes(channel) || channel === 'cash') {
      throw new TypeError('A valid sales date and digital payment channel are required.');
    }
    if (!Array.isArray(credits)) throw new TypeError('Credits must be a list.');
    let received = null;
    let fees = 0;
    const entries = [];
    const unassigned = [];
    for (const entry of credits) {
      if (!entry || entry.channel !== channel || entry.confirmed === false) continue;
      const kind = entry.kind || 'customer_credit';
      if (['mixed', 'mixed_payout', 'unidentified'].includes(kind)) {
        unassigned.push(entry);
        continue;
      }
      if (kind !== 'customer_credit') continue;
      if (!validDate(entry.salesDate) || !validDate(entry.receiptDate)) {
        unassigned.push(entry);
        continue;
      }
      if (entry.salesDate !== salesDate) continue;
      const net = amount(entry.amount, 'Actual customer credit');
      if (net == null) throw new TypeError('Actual customer credit is required, including an explicit zero.');
      const fee = entry.feeDocumented === false ? 0 : amount(entry.fee, 'Documented withheld fee', true);
      received = signedSum('Actual customer credits', received == null ? 0 : received, net);
      fees = signedSum('Documented withheld fees', fees, fee);
      entries.push(entry);
    }
    if (received == null && checked === true) received = 0;
    return { received, fees, entries, unassigned };
  }

  return Object.freeze({
    VERSION, CHANNELS, parseMoney, formatMoney, decimalMoney, validDate, businessDate,
    compareCash, compareDigital, summarizeCredits
  });
});
