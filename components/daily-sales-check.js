/* No network, storage, name-bearing form fields, or tracking for the free check. */
(function () {
  'use strict';

  const math = window.SenzBooksMath;
  const form = document.getElementById('daily-sales-form');
  if (!form) return;
  if (!math) {
    document.getElementById('sales-load-error').hidden = false;
    return;
  }

  const channels = Object.freeze([
    { id: 'cash', label: 'Cash' },
    { id: 'gcash', label: 'GCash' },
    { id: 'maya', label: 'Maya' },
    { id: 'bank_transfer', label: 'Bank transfer' }
  ]);
  const statuses = Object.freeze({
    not_checked: 'Not checked', matched: 'Matched', pending: 'Pending',
    difference: 'Difference', explained: 'Explained'
  });
  const main = document.getElementById('sales-channels');
  const errorNode = document.getElementById('sales-error');
  const mode = document.getElementById('sales-mode');
  const results = document.getElementById('sales-result-body');
  const resultList = document.getElementById('sales-results');
  const analysis = document.getElementById('sales-analysis');
  const resultTitle = document.getElementById('sales-result-title');
  const instruction = document.getElementById('sales-result-instruction');
  const initialInstruction = instruction.textContent;
  const sample = document.getElementById('sales-sample');
  const reset = document.getElementById('sales-reset');
  const check = document.getElementById('sales-check');
  const inputs = new Map();

  function create(tag, text, className) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function rowField(channel, key, title, options = {}) {
    const wrapper = create('div', null, 'dsc-field' + (options.wide ? ' dsc-field-wide' : ''));
    const id = 'sales-' + channel.id + '-' + key;
    const label = create('label', title);
    label.htmlFor = id;
    const field = create(options.kind || 'input');
    field.id = id;
    if (options.kind === 'select') {
      for (const [value, caption] of [['', 'No follow-up status'], ['pending', 'Pending'], ['explained', 'Explained']]) {
        const option = create('option', caption);
        option.value = value;
        field.append(option);
      }
    } else if (options.kind === 'textarea') {
      field.rows = 2;
      field.maxLength = 240;
      field.placeholder = 'Example: provider pays out tomorrow';
    } else {
      field.type = 'text';
      field.inputMode = 'decimal';
      field.maxLength = 26;
      field.autocomplete = 'off';
      field.placeholder = 'e.g. 500.00';
    }
    wrapper.append(label, field);
    if (options.hint) {
      const hint = create('small', options.hint);
      hint.id = id + '-hint';
      field.setAttribute('aria-describedby', hint.id);
      wrapper.append(hint);
    }
    inputs.get(channel.id).set(key, { field, title, kind: options.kind || 'input' });
    return wrapper;
  }

  function renderChannel(channel) {
    const cash = channel.id === 'cash';
    const group = create('fieldset', null, 'dsc-channel');
    group.dataset.channel = channel.id;
    inputs.set(channel.id, new Map());
    group.append(create('legend', channel.label));
    const fields = create('div', null, 'dsc-fields');
    fields.append(rowField(channel, 'sold', 'Sales recorded', { hint: 'Before subtracting refunds' }));
    fields.append(rowField(channel, cash ? 'counted' : 'received', cash ? 'Counted drawer' : 'Money received', { hint: cash ? 'Cash in the drawer at close' : 'Confirmed credits for this day’s sales' }));
    if (cash) {
      fields.append(rowField(channel, 'opening', 'Opening cash', { hint: 'Cash in the drawer before sales' }));
    }
    group.append(fields);
    const options = create('details', null, 'dsc-options');
    options.append(create('summary', 'Adjustments and follow-up'));
    const details = create('div', null, 'dsc-fields');
    if (cash) {
      options.append(create('p', 'Leave an adjustment blank if it did not apply. Enter a movement only once.', 'dsc-option-help'));
      details.append(rowField(channel, 'refunds', 'Cash refunds'), rowField(channel, 'expenses', 'Cash expenses'),
        rowField(channel, 'added', 'Other cash added', { hint: 'Not sales, e.g. adding to the float' }),
        rowField(channel, 'removed', 'Other cash removed', { hint: 'Not expenses, e.g. taking cash to the bank' }));
    } else {
      options.append(create('p', 'Use only confirmed customer credits. Leave mixed, unidentified payouts out until you can assign them. Do not count top-ups, own-account transfers, or unrelated deposits.', 'dsc-option-help'));
      details.append(rowField(channel, 'refunds', 'Total refunds for these sales'),
        rowField(channel, 'fees', 'Documented fees withheld', { hint: 'Fees the provider deducted from the credit you entered' }),
        rowField(channel, 'independentRefunds', 'Refunds paid separately', { wide: true, hint: 'Part of total refunds. Leave blank for a refund already taken out of the credit.' }));
    }
    details.append(rowField(channel, 'resolution', 'Follow-up status', { kind: 'select', wide: true }),
      rowField(channel, 'note', 'Note for this difference', { kind: 'textarea', wide: true, hint: 'Required for Pending or Explained. Don’t enter customer details.' }));
    options.append(details);
    group.append(options);
    main.append(group);
  }

  function clearErrors() {
    errorNode.textContent = '';
    errorNode.hidden = true;
    for (const field of form.querySelectorAll('[aria-invalid]')) field.removeAttribute('aria-invalid');
  }

  function validate(channel) {
    const payload = {};
    const fields = inputs.get(channel.id);
    for (const [key, meta] of fields) {
      try {
        payload[key] = meta.kind === 'input' ? math.parseMoney(meta.field.value, meta.title) : meta.field.value.trim();
      } catch (cause) {
        cause.input = meta.field;
        throw cause;
      }
    }
    if (payload.resolution && !payload.note) {
      const error = new Error('Add a note to mark a difference as Pending or Explained.');
      error.input = fields.get('note').field;
      throw error;
    }
    if (payload.independentRefunds != null && payload.independentRefunds > (payload.refunds ?? 0)) {
      const error = new Error('Refunds paid separately cannot exceed total refunds.');
      error.input = fields.get('independentRefunds').field;
      throw error;
    }
    return payload;
  }

  function moneyTerm(dl, key, label, amount) {
    const wrap = create('div');
    const value = create('dd', amount == null ? 'Not entered' : math.formatMoney(amount));
    value.dataset.value = key;
    wrap.append(create('dt', label), value);
    dl.append(wrap);
  }

  function showResult(channel, input, result) {
    const isCash = channel.id === 'cash';
    const row = create('li');
    row.dataset.result = channel.id;
    row.dataset.status = result.status;
    const heading = create('div', null, 'dsc-row-title');
    heading.append(create('strong', channel.label), create('span', statuses[result.status], 'dsc-status'));
    const values = create('dl');
    moneyTerm(values, 'sold', 'Sales recorded', input.sold);
    moneyTerm(values, 'received', isCash ? 'Counted drawer' : 'Money received', isCash ? input.counted : input.received);
    if (result.expected != null) moneyTerm(values, 'expected', isCash ? 'Expected drawer' : 'Sales less refunds', result.expected);
    if (!isCash && result.compared != null && (result.fees || result.independentRefunds)) {
      moneyTerm(values, 'compared', 'Credit after adjustments', result.compared);
    }
    if (result.gap != null && result.gap !== 0) {
      moneyTerm(values, 'gap', result.gap < 0 ? 'Short by' : 'Over by', Math.abs(result.gap));
    }
    row.append(heading, values);
    if (result.status === 'not_checked' && input.sold != null) {
      row.append(create('p', isCash ? 'Enter cash counted at close and the opening cash to compare.' : 'Enter the confirmed credit. Use zero only if you know nothing arrived.'));
    }
    if (result.status === 'pending' || result.status === 'explained') row.append(create('p', 'Your note: ' + result.reason));
    return row;
  }

  function run() {
    clearErrors();
    const summary = { matched: 0, needsCheck: 0, notChecked: 0 };
    const output = document.createDocumentFragment();
    for (const channel of channels) {
      try {
        const input = validate(channel);
        const result = channel.id === 'cash' ? math.compareCash(input) : math.compareDigital(input);
        if (result.status === 'matched') summary.matched++;
        else if (result.status === 'not_checked') summary.notChecked++;
        else summary.needsCheck++;
        output.append(showResult(channel, input, result));
      } catch (error) {
        resultList.replaceChildren();
        results.hidden = true;
        instruction.textContent = 'Correct the highlighted entry and check again.';
        errorNode.textContent = channel.label + ': ' + error.message;
        errorNode.hidden = false;
        if (error.input) {
          error.input.setAttribute('aria-invalid', 'true');
          const details = error.input.closest('details');
          if (details) details.open = true;
          error.input.focus();
        }
        return;
      }
    }
    resultList.replaceChildren(output);
    analysis.textContent = summary.matched + ' matched · ' + summary.needsCheck + ' needing a check · ' + summary.notChecked + ' not checked';
    instruction.textContent = mode.hidden ? 'Compare each payment channel below.' : 'Sample results. No business records were loaded.';
    results.hidden = false;
    resultTitle.focus();
  }

  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    document.getElementById('sales-pilot-link').href = 'http://127.0.0.1:4301/books';
  }
  for (const channel of channels) renderChannel(channel);
  sample.disabled = false;
  reset.disabled = false;
  check.disabled = false;

  form.addEventListener('submit', event => {
    event.preventDefault();
    run();
  });
  form.addEventListener('input', () => {
    clearErrors();
    if (!results.hidden) {
      results.hidden = true;
      resultList.replaceChildren();
      instruction.textContent = 'You changed an amount or note. Check the totals again for an updated result.';
    }
  });
  reset.addEventListener('click', () => {
    form.reset();
    form.querySelectorAll('details').forEach(detail => { detail.open = false; });
    clearErrors();
    resultList.replaceChildren();
    analysis.textContent = '';
    results.hidden = true;
    mode.hidden = true;
    instruction.textContent = initialInstruction;
    inputs.get('cash').get('sold').field.focus();
  });
  sample.addEventListener('click', () => {
    const data = {
      cash: { opening: '1000', sold: '2500', counted: '3250', refunds: '50', expenses: '200' },
      gcash: { sold: '5000', received: '4500', fees: '100' },
      maya: { sold: '1200', received: '1200' }
    };
    form.reset();
    for (const [channel, fields] of Object.entries(data)) {
      for (const [key, value] of Object.entries(fields)) inputs.get(channel).get(key).field.value = value;
    }
    form.querySelectorAll('details').forEach(detail => { detail.open = false; });
    mode.hidden = false;
    run();
  });
})();
