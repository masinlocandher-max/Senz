/* Browser-local CSV utilities. No files or results are sent to SENZ. */
(() => {
  function parseCsv(text) {
    if (typeof text !== 'string' || !text.trim()) throw new Error('Enter a CSV with a header row.');
    if (text.length > 2000000) throw new Error('This CSV is too large. Split it into smaller batches.');
    const source = text.replace(/^\uFEFF/, '');
    const rows = [];
    let row = [], field = '', state = 'unquoted';
    const endField = () => { row.push(field); field = ''; state = 'unquoted'; };
    const endRow = () => {
      endField();
      if (row.length !== 1 || row[0].trim() !== '') rows.push(row);
      row = [];
      if (rows.length > 20000) throw new Error('Use a CSV with no more than 20,000 records, including the header.');
    };
    for (let i = 0; i < source.length; i += 1) {
      const char = source[i];
      if (state === 'quoted') {
        if (char === '"' && source[i + 1] === '"') { field += '"'; i += 1; }
        else if (char === '"') state = 'after quote';
        else field += char;
        continue;
      }
      if (char === ',') {
        endField();
      } else if (char === '\r' || char === '\n') {
        if (char === '\r' && source[i + 1] === '\n') i += 1;
        endRow();
      } else if (char === '"' && state === 'unquoted' && field === '') {
        state = 'quoted';
      } else if (state === 'unquoted' && char !== '"') {
        field += char;
      } else if (state !== 'after quote' || (char !== ' ' && char !== '\t')) {
        throw new Error('Check the quotation marks near CSV record ' + (rows.length + 1) + '.');
      }
    }
    if (state === 'quoted') throw new Error('Close the quoted field near CSV record ' + (rows.length + 1) + '.');
    if (field || row.length || state === 'after quote') endRow();
    if (!rows.length) throw new Error('Enter a CSV with a header row.');
    return rows;
  }

  function stringifyCsv(rows) {
    function safeCell(value) {
      let cell = String(value ?? '');
      const decimal = /^-\d+(?:\.\d+)?$/;
      if (/^\s*[=+@-]/u.test(cell) && !decimal.test(cell)) cell = "'" + cell;
      return /[",\r\n]|^\s|\s$/.test(cell) ? '"' + cell.replace(/"/g, '""') + '"' : cell;
    }
    return rows.map(row => row.map(safeCell).join(',')).join('\r\n') + '\r\n';
  }

  const columnKey = value => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

  function readTable(text, label, required, allowEmpty = false) {
    let parsed;
    try { parsed = parseCsv(text); } catch (error) { throw new Error(label + '. ' + error.message); }
    const [header, ...records] = parsed;
    const columns = header.map(columnKey);
    const missing = required.filter(name => !columns.includes(name));
    if (missing.length) throw new Error(label + ' is missing ' + missing.join(', ') + '.');
    if (columns.some(name => !name) || new Set(columns).size !== columns.length) {
      throw new Error(label + ' needs unique, non-empty column names.');
    }
    if (!records.length && !allowEmpty) throw new Error(label + ' needs at least one data record.');
    return {
      columns,
      rows: records.map((cells, position) => {
        const sourceRow = position + 2;
        if (cells.length !== header.length) {
          throw new Error(label + ', record ' + sourceRow + ' has ' + cells.length + ' columns. Expected ' + header.length + '.');
        }
        return { sourceRow, cells, value: name => cells[columns.indexOf(name)]?.trim() ?? '' };
      })
    };
  }

  function decimal(value, precision, allowNegative, context) {
    const match = /^(-?)(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?$/.exec(value);
    if (!match || (match[1] && !allowNegative) || (match[3]?.length ?? 0) > precision) {
      throw new Error(context + ' must be ' + (allowNegative ? 'a' : 'a non-negative') + ' number with at most ' + precision + ' decimal places, without a currency symbol.');
    }
    const integer = match[2].replace(/,/g, '');
    if (integer.length > 15) throw new Error(context + ' is too large. Use at most 15 whole-number digits.');
    const units = BigInt(integer) * (10n ** BigInt(precision)) + BigInt((match[3] ?? '').padEnd(precision, '0'));
    return match[1] ? -units : units;
  }

  function formatted(value, precision, trimFraction = false) {
    if (value == null) return '';
    const absolute = (value < 0n ? -value : value).toString().padStart(precision + 1, '0');
    const integer = absolute.slice(0, -precision);
    const fraction = trimFraction ? absolute.slice(-precision).replace(/0+$/, '') : absolute.slice(-precision);
    return (value < 0n ? '-' : '') + integer + (fraction ? '.' + fraction : '');
  }

  function keyedTable(text, label, key, valueFields) {
    const table = readTable(text, label, [key, ...valueFields.map(field => field[0])], true);
    const result = new Map();
    for (const row of table.rows) {
      const code = row.value(key);
      if (!code) throw new Error(label + ', record ' + row.sourceRow + ' needs a ' + key + '.');
      const values = Object.fromEntries(valueFields.map(([name, precision, allowNegative]) => [
        name, decimal(row.value(name), precision, allowNegative, label + ', record ' + row.sourceRow + ' ' + name)
      ]));
      if (!result.has(code)) result.set(code, []);
      result.get(code).push({ sourceRow: row.sourceRow, ...values });
    }
    return result;
  }

  const numberOf = (count, noun) => count + ' ' + noun + (count === 1 ? '' : 's');
  const places = (label, entries) => entries?.length ? label + ' ' + entries.map(item => item.sourceRow).join(', ') : '';
  const records = (...placesList) => placesList.filter(Boolean).join(' / ');

  function supplierBill(inputs) {
    const fields = [['quantity', 6, false], ['unit_price', 2, false]];
    const order = keyedTable(inputs.order, 'Orders CSV', 'sku', fields);
    const delivery = keyedTable(inputs.delivery, 'Deliveries CSV', 'sku', fields.slice(0, 1));
    const invoice = keyedTable(inputs.invoice, 'Invoices CSV', 'sku', fields);
    const skus = new Set([...order.keys(), ...delivery.keys(), ...invoice.keys()]);
    if (!skus.size) throw new Error('Add at least one order, delivery, or invoice record.');
    const columns = ['SKU', 'Ordered quantity', 'Received quantity', 'Billed quantity', 'Agreed unit price', 'Billed unit price', 'Review', 'CSV records'];
    const rows = [];
    for (const sku of skus) {
      const found = [order.get(sku), delivery.get(sku), invoice.get(sku)];
      const sourceRows = records(places('Order', found[0]), places('Delivery', found[1]), places('Invoice', found[2]));
      if (found.some(items => items?.length > 1)) {
        rows.push([sku, '', '', '', '', '', 'Repeated SKU in a file. Check or consolidate the relevant records before comparing.', sourceRows]);
        continue;
      }
      const [ordered, received, billed] = found.map(list => list?.[0]);
      const flags = [];
      if (!ordered) flags.push('No matching order');
      if (!received) flags.push('No matching delivery');
      if (!billed) flags.push('No matching invoice');
      if (ordered && received && ordered.quantity !== received.quantity) flags.push('Received quantity differs from order');
      if (received && billed && received.quantity !== billed.quantity) flags.push('Billed quantity differs from receipt');
      if (ordered && !received && billed && ordered.quantity !== billed.quantity) flags.push('Billed quantity differs from order');
      if (ordered && billed && ordered.unit_price !== billed.unit_price) flags.push('Billed unit price differs from order');
      if (flags.length) rows.push([
        sku,
        formatted(ordered?.quantity, 6, true),
        formatted(received?.quantity, 6, true),
        formatted(billed?.quantity, 6, true),
        formatted(ordered?.unit_price, 2),
        formatted(billed?.unit_price, 2),
        flags.join('. ') + '.',
        sourceRows
      ]);
    }
    return { columns, rows, summary: numberOf(skus.size, 'SKU') + ' checked. ' + numberOf(rows.length, 'SKU') + ' to review.' };
  }

  function codPayout(inputs) {
    const fields = [['amount', 2, true]];
    const orders = keyedTable(inputs.orders, 'Orders CSV', 'waybill', fields);
    const payouts = keyedTable(inputs.payouts, 'Payouts CSV', 'waybill', fields);
    const ids = new Set([...orders.keys(), ...payouts.keys()]);
    if (!ids.size) throw new Error('Add at least one order or payout record.');
    const columns = ['Waybill', 'Expected net payout', 'Reported net payout', 'Difference (reported minus expected)', 'Review', 'CSV records'];
    const rows = [];
    for (const id of ids) {
      const orderSet = orders.get(id), payoutSet = payouts.get(id);
      const sourceRows = records(places('Order', orderSet), places('Payout', payoutSet));
      if (orderSet?.length > 1 || payoutSet?.length > 1) {
        rows.push([id, '', '', '', 'Repeated waybill. Check or consolidate the relevant records before comparing.', sourceRows]);
        continue;
      }
      const expected = orderSet?.[0].amount, received = payoutSet?.[0].amount;
      if (expected == null) rows.push([id, '', formatted(received, 2), '', 'Payout without a matching order.', sourceRows]);
      else if (received == null) rows.push([id, formatted(expected, 2), '', '', 'Order without a matching payout.', sourceRows]);
      else if (expected !== received) rows.push([id, formatted(expected, 2), formatted(received, 2), formatted(received - expected, 2), 'Net payout differs from expected.', sourceRows]);
    }
    return { columns, rows, summary: numberOf(ids.size, 'waybill') + ' checked. ' + numberOf(rows.length, 'waybill') + ' to review.' };
  }

  const units = new Map([
    ['pc', 'pc'], ['pcs', 'pc'], ['piece', 'pc'], ['pieces', 'pc'], ['each', 'pc'], ['ea', 'pc'], ['unit', 'pc'], ['units', 'pc'],
    ['pack', 'pack'], ['packs', 'pack'], ['packet', 'pack'], ['packets', 'pack'], ['pkt', 'pack'],
    ['box', 'box'], ['boxes', 'box'], ['case', 'case'], ['cases', 'case'], ['carton', 'carton'], ['cartons', 'carton'],
    ['bag', 'bag'], ['bags', 'bag'], ['bottle', 'bottle'], ['bottles', 'bottle'], ['set', 'set'], ['sets', 'set'],
    ['pair', 'pair'], ['pairs', 'pair'], ['roll', 'roll'], ['rolls', 'roll'], ['dozen', 'dozen'],
    ['g', 'g'], ['gram', 'g'], ['grams', 'g'], ['kg', 'kg'], ['kgs', 'kg'], ['kilogram', 'kg'], ['kilograms', 'kg'],
    ['ml', 'mL'], ['milliliter', 'mL'], ['milliliters', 'mL'], ['millilitre', 'mL'], ['millilitres', 'mL'],
    ['l', 'L'], ['liter', 'L'], ['liters', 'L'], ['litre', 'L'], ['litres', 'L'],
    ['mm', 'mm'], ['cm', 'cm'], ['m', 'm'], ['meter', 'm'], ['meters', 'm'], ['metre', 'm'], ['metres', 'm']
  ]);

  function catalogCleaner(inputs) {
    const table = readTable(inputs.catalog, 'Catalog CSV', ['sku', 'name', 'unit']);
    const counts = new Map();
    for (const row of table.rows) {
      const sku = row.value('sku');
      if (sku) counts.set(sku, (counts.get(sku) || 0) + 1);
    }
    const reviewColumn = table.columns.includes('review_flags') ? 'senz_review_flags' : 'review_flags';
    let label = reviewColumn;
    for (let suffix = 2; table.columns.includes(label); suffix += 1) label = reviewColumn + '_' + suffix;
    let flagged = 0;
    const rows = table.rows.map(row => {
      const values = row.cells.slice();
      const sku = row.value('sku'), name = row.value('name'), unit = row.value('unit');
      const canonicalUnit = units.get(unit.toLowerCase().replace(/\.$/, ''));
      const flags = [];
      if (!sku) flags.push('Missing SKU');
      if (!name) flags.push('Missing product name');
      if (!unit) flags.push('Missing unit');
      else if (!canonicalUnit) flags.push('Unrecognized unit kept');
      if ((counts.get(sku) || 0) > 1) flags.push('Repeated SKU');
      values[table.columns.indexOf('sku')] = sku;
      values[table.columns.indexOf('name')] = name;
      values[table.columns.indexOf('unit')] = canonicalUnit || unit;
      if (flags.length) flagged += 1;
      return [...values, flags.length ? 'Record ' + row.sourceRow + '. ' + flags.join('. ') + '.' : ''];
    });
    return {
      columns: [...table.columns, label],
      rows,
      summary: numberOf(rows.length, 'product record') + ' cleaned. ' + numberOf(flagged, 'record') + ' to review. No rows removed.'
    };
  }

  const examples = {
    'supplier-bill': {
      order: 'sku,quantity,unit_price\n001,12,250.00\n002,8,50.00',
      delivery: 'sku,quantity\n001,11\n002,8',
      invoice: 'sku,quantity,unit_price\n001,12,250.00\n002,8,52.00'
    },
    'cod-payout': {
      orders: 'waybill,amount\n0007,100.00\n0008,150.00',
      payouts: 'waybill,amount\n0007,95.00\n0009,33.00'
    },
    'catalog-cleaner': {
      catalog: 'SKU,Name,Unit,Brand\n001,"Widget, Blue",pieces,Sample Co\n002,Grease,kg,Sample Co\n001,"Widget, Red",sack,Sample Co'
    }
  };

  function run(id, inputs = {}) {
    if (id === 'supplier-bill') return supplierBill(inputs);
    if (id === 'cod-payout') return codPayout(inputs);
    if (id === 'catalog-cleaner') return catalogCleaner(inputs);
    throw new Error('Choose a CSV tool.');
  }

  const api = { parseCsv, stringifyCsv, run, examples };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.SenzFreeToolsCsv = api;
})();
