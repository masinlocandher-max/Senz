(function () {
  'use strict';
  const csv = window.SenzFreeToolsCsv;
  const forms = window.SenzFreeToolsForms;
  const directory = document.querySelector('#tools-directory');
  const workspace = document.querySelector('#tool-workspace');
  if (!csv || !forms || !workspace || !directory) return;

  const content = document.querySelector('#tool-content');
  const heading = document.querySelector('#tool-heading');
  const intro = document.querySelector('#tool-intro');
  const output = workspace.querySelector('[data-tool-result]');
  const cards = new Map([...directory.querySelectorAll('[data-tool-link]')].map(link => [link.hash.slice(1), link]));
  const limit = 1024 * 1024;
  const fileTools = {
    'supplier-bill': {
      intro: 'Compare one purchasing batch. Use a consolidated line per SKU per file, the same unit of measure and currency, and unit prices on the same tax basis. Repeated SKUs are flagged for review.',
      inputs: [
        ['order', 'Purchase orders', 'sku,quantity,unit_price'],
        ['delivery', 'Delivery receipts', 'sku,quantity'],
        ['invoice', 'Supplier invoices', 'sku,quantity,unit_price']
      ]
    },
    'cod-payout': {
      intro: 'Compare expected net amounts against reported remittances for the same payout period and currency. Enter one line per waybill in each file. Review fees and timing before treating a difference as unpaid.',
      inputs: [
        ['orders', 'Orders with expected net payouts', 'waybill,amount'],
        ['payouts', 'Courier remittance report', 'waybill,amount']
      ]
    },
    'catalog-cleaner': {
      intro: 'Standardize supported units and column names. Extra columns are retained. Repeated SKUs and unfamiliar units are marked for review, not deleted.',
      inputs: [['catalog', 'Product catalog', 'sku,name,unit']]
    }
  };

  let current = '';

  function element(tag, text, props = {}) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    for (const [key, value] of Object.entries(props)) {
      if (key === 'className') el.className = value;
      else el.setAttribute(key, value);
    }
    return el;
  }

  function action(text, name, primary = false, type = 'button') {
    return element('button', text, { type, className: primary ? 'ft-button ft-button-primary' : 'ft-button', [name]: '' });
  }

  function hideResult() {
    output.hidden = true;
    output.replaceChildren();
  }

  function download(filename, mime, text) {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const link = element('a', null, { href: url, download: filename, hidden: '' });
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  function table(caption, columns, rows) {
    const wrapper = element('div', null, { className: 'ft-scroll-table', tabindex: '0', role: 'region', 'aria-label': caption });
    const data = element('table');
    const head = element('thead');
    const header = element('tr');
    columns.forEach(label => header.append(element('th', label, { scope: 'col' })));
    head.append(header);
    data.append(head);
    const body = element('tbody');
    rows.forEach(values => {
      const row = element('tr');
      values.forEach(value => row.append(element('td', value)));
      body.append(row);
    });
    data.append(body);
    wrapper.append(data);
    return wrapper;
  }

  function present(title, body, actions) {
    output.className = 'ft-result';
    output.replaceChildren(
      element('h2', title, { tabindex: '-1' }),
      body,
      actions
    );
    output.hidden = false;
    output.firstChild.focus({ preventScroll: true });
    output.scrollIntoView({ block: 'start' });
  }

  function showCsv(id, result) {
    const body = element('div', null, { className: 'ft-result-main' });
    body.append(element('p', result.summary));
    if (result.rows.length) {
      body.append(table('Results preview', result.columns, result.rows.slice(0, 50)));
      if (result.rows.length > 50) {
        body.append(element('p', 'Showing the first 50 rows. The download includes the full result.', { className: 'ft-caption' }));
      }
    }
    body.append(element('p', 'If you open the CSV in a spreadsheet, import identifier columns as text to preserve leading zeros.', { className: 'ft-caption' }));
    const actions = element('div', null, { className: 'ft-actions' });
    const button = action('Download CSV', 'data-tool-download', true);
    button.addEventListener('click', () => download(id + '-results.csv', 'text/csv;charset=utf-8', '\uFEFF' + csv.stringifyCsv([result.columns, ...result.rows])));
    actions.append(button);
    present('Results', body, actions);
  }

  function showReport(result) {
    const body = element('div', null, { className: 'ft-result-main' });
    for (const section of result.sections) {
      body.append(element('h3', section.heading));
      const list = element('dl');
      for (const { label, value } of section.lines) list.append(element('dt', label), element('dd', value));
      body.append(list);
    }
    if (result.items?.rows.length) {
      body.append(element('h3', result.items.heading), table(result.items.heading, result.items.columns, result.items.rows));
    }
    const actions = element('div', null, { className: 'ft-actions' });
    if (result.download) {
      const btn = action('Download calendar (.ics)', 'data-tool-download', true);
      btn.addEventListener('click', () => download(result.download.filename, result.download.mime, result.download.text));
      actions.append(btn);
      body.append(element('p', 'Import the downloaded file in your calendar. Check the dates after import.', { className: 'ft-caption' }));
    } else {
      const btn = action('Print or save as PDF', 'data-tool-print', true);
      btn.addEventListener('click', () => window.print());
      actions.append(btn);
      body.append(element('p', 'Choose Save as PDF in your browser’s print dialog to download a copy.', { className: 'ft-caption' }));
    }
    present(result.title, body, actions);
  }

  function formFrame(generateLabel) {
    const form = element('form', null, { className: 'ft-form' });
    const sample = action('Try sample data', 'data-tool-sample');
    const clear = action('Clear inputs', 'data-tool-clear');
    const top = element('div', null, { className: 'ft-actions' });
    top.append(sample, clear);
    const note = element('p', 'No account required. Inputs and files are processed on this page and are not sent to SENZ. Download any result you want to keep.', { className: 'ft-intro' });
    const fields = element('div', null, { className: 'ft-field-grid' });
    const end = element('div', null, { className: 'ft-form-end' });
    const error = element('p', null, { className: 'ft-error', tabindex: '-1', role: 'alert', hidden: '' });
    const generate = action(generateLabel, 'data-tool-generate', true, 'submit');
    end.append(error, generate);
    form.append(top, note, fields, end);
    const fail = message => {
      error.textContent = message;
      error.hidden = false;
      error.focus();
    };
    const update = () => {
      error.hidden = true;
      error.textContent = '';
      hideResult();
    };
    form.addEventListener('input', update);
    return { form, sample, clear, fields, end, generate, fail, update };
  }

  function csvForm(id, config) {
    const ui = formFrame('Check CSV files');
    if (id === 'catalog-cleaner') ui.generate.textContent = 'Clean catalog';
    const inputs = {};
    let generation = 0;
    let pending = 0;
    for (const [key, label, header] of config.inputs) {
      const base = 'tool-' + id + '-' + key;
      const box = element('fieldset', null, { className: 'ft-csv-card' });
      box.append(element('legend', label));
      const paste = element('div', null, { className: 'ft-field' });
      const fileGroup = element('div', null, { className: 'ft-field' });
      const input = element('textarea', null, { id: base, className: 'ft-csv-text', required: '', 'aria-describedby': base + '-help', spellcheck: 'false', maxlength: String(limit), placeholder: header });
      const file = element('input', null, { type: 'file', id: base + '-file', accept: '.csv,text/csv' });
      const hint = element('p', 'Required headers: ' + header + '. Max 1 MB per file.', { id: base + '-help', className: 'ft-input-help' });
      const template = action('Download blank CSV template', 'data-tool-template');
      template.addEventListener('click', () => download(id + '-' + key + '-template.csv', 'text/csv;charset=utf-8', header + '\r\n'));
      paste.append(element('label', 'Paste CSV', { for: base }), input, hint, template);
      fileGroup.append(element('label', 'Choose local CSV file', { for: file.id }), file);
      file.addEventListener('change', async () => {
        const selected = file.files[0];
        if (!selected) return;
        if (selected.size > limit) {
          file.value = '';
          ui.fail(label + ': choose a CSV no larger than 1 MB.');
          return;
        }
        const request = generation;
        pending++;
        ui.generate.disabled = true;
        try {
          const data = await selected.text();
          if (generation !== request || file.files[0] !== selected) return;
          input.value = data;
          ui.update();
        } catch {
          if (generation === request) ui.fail(label + ' could not be read. Paste the CSV as text.');
        } finally {
          if (generation === request && --pending === 0) ui.generate.disabled = false;
        }
      });
      box.append(paste, fileGroup);
      ui.fields.append(box);
      inputs[key] = { input, file };
    }

    const resetFiles = () => {
      generation++;
      pending = 0;
      ui.generate.disabled = false;
      for (const { file } of Object.values(inputs)) file.value = '';
    };
    ui.sample.addEventListener('click', () => {
      resetFiles();
      for (const [key, { input }] of Object.entries(inputs)) input.value = csv.examples[id][key];
      ui.update();
      Object.values(inputs)[0].input.focus();
    });
    ui.clear.addEventListener('click', () => {
      resetFiles();
      ui.form.reset();
      ui.update();
      Object.values(inputs)[0].input.focus();
    });
    ui.form.addEventListener('submit', event => {
      event.preventDefault();
      ui.update();
      if (pending) {
        ui.fail('Wait for the local CSV files to finish loading.');
        return;
      }
      try {
        const values = Object.fromEntries(Object.entries(inputs).map(([key, { input }]) => [key, input.value]));
        if (Object.values(values).some(value => new Blob([value]).size > limit)) throw new Error('Keep each CSV under 1 MB.');
        showCsv(id, csv.run(id, values));
      } catch (error) {
        ui.fail(error.message || 'Check the CSV and try again.');
      }
    });
    return ui.form;
  }

  function fieldSet(fields, id, target) {
    const controls = {};
    for (const field of fields) {
      const { key, type, required, placeholder, hint, options } = field;
      const controlId = id + '-' + key;
      const wrap = element('div', null, { className: type === 'textarea' ? 'ft-field ft-full' : 'ft-field' });
      const label = element('label', field.label + (required ? ' (required)' : ''), { for: controlId });
      const attributes = { id: controlId, name: key };
      if (required) attributes.required = '';
      if (placeholder) attributes.placeholder = placeholder;
      if (hint) attributes['aria-describedby'] = controlId + '-help';
      let control;
      if (type === 'select') {
        control = element('select', null, attributes);
        control.append(element('option', 'Select an option', { value: '' }));
        for (const option of options) control.append(element('option', option, { value: option }));
      } else if (type === 'textarea') {
        control = element('textarea', null, { ...attributes, maxlength: '4000' });
      } else {
        control = element('input', null, { ...attributes, type, ...(type === 'text' ? { maxlength: '300' } : {}), ...(type === 'number' ? { step: 'any' } : {}) });
      }
      wrap.append(label, control);
      if (hint) wrap.append(element('p', hint, { className: 'ft-input-help', id: controlId + '-help' }));
      target.append(wrap);
      controls[key] = control;
    }
    return controls;
  }

  function reportForm(id, config) {
    const ui = formFrame(id === 'lease-calendar' ? 'Review calendar dates' : 'Generate report');
    const primaryLegend = element('h3', config.section, { className: 'ft-subheading' });
    ui.form.insertBefore(primaryLegend, ui.fields);
    const mainFields = fieldSet(config.fields, 'tool-' + id, ui.fields);
    const rows = [];
    let nextId = 0;
    let rowList;
    let add;

    const fill = (controls, values = {}) => {
      for (const [key, control] of Object.entries(controls)) control.value = values[key] ?? '';
    };
    const collect = controls => Object.fromEntries(Object.entries(controls).map(([key, control]) => [key, control.value]));
    const renumber = () => rows.forEach((row, index) => {
      row.label.textContent = 'Entry ' + (index + 1);
      row.remove.setAttribute('aria-label', 'Remove entry ' + (index + 1));
    });
    function appendRow(data, focus) {
      const card = element('fieldset', null, { className: 'ft-repeat-card' });
      const label = element('legend');
      const grid = element('div', null, { className: 'ft-field-grid' });
      const controls = fieldSet(config.group.fields, 'tool-' + id + '-row-' + nextId++, grid);
      fill(controls, data);
      const remove = action('Remove entry', 'data-tool-remove-row');
      remove.classList.add('ft-remove');
      const row = { card, label, remove, controls };
      remove.addEventListener('click', () => {
        const index = rows.indexOf(row);
        rows.splice(index, 1);
        row.card.remove();
        renumber();
        ui.update();
        if (rows[index]) Object.values(rows[index].controls)[0]?.focus();
        else add.focus();
      });
      card.append(label, grid, remove);
      rowList.append(card);
      rows.push(row);
      renumber();
      if (focus) Object.values(controls)[0]?.focus();
    }

    if (config.group) {
      const repeat = element('fieldset', null, { className: 'ft-repeater' });
      const legend = element('legend', config.group.label);
      rowList = element('div', null, { className: 'ft-repeat-list' });
      add = action(config.group.addLabel, 'data-tool-add-row');
      add.addEventListener('click', () => {
        ui.update();
        appendRow({}, true);
      });
      repeat.append(legend, rowList, add);
      ui.form.insertBefore(repeat, ui.end);
      appendRow({}, false);
    }

    function load(values, items) {
      fill(mainFields, values);
      if (rowList) {
        rows.length = 0;
        rowList.replaceChildren();
        (items.length ? items : [{}]).forEach(item => appendRow(item, false));
      }
      ui.update();
      const first = Object.values(mainFields)[0] || (rows[0] && Object.values(rows[0].controls)[0]);
      first?.focus();
    }
    ui.sample.addEventListener('click', () => load(config.sample.values, config.sample.items));
    ui.clear.addEventListener('click', () => load({}, []));
    ui.form.addEventListener('submit', event => {
      event.preventDefault();
      ui.update();
      try {
        showReport(forms.run(id, collect(mainFields), rows.map(row => collect(row.controls))));
      } catch (error) {
        ui.fail(error.message || 'Check the information and try again.');
      }
    });
    return ui.form;
  }

  function route(focus) {
    const id = window.location.hash.slice(1);
    const found = cards.has(id) && (fileTools[id] || forms.tools[id]);
    if (!found) {
      if (!current) return;
      const returningFrom = current;
      current = '';
      directory.hidden = false;
      workspace.hidden = true;
      content.replaceChildren();
      hideResult();
      if (focus) (cards.get(returningFrom) || document.querySelector('#tools-title')).focus();
      return;
    }
    if (current === id) return;
    current = id;
    hideResult();
    heading.textContent = cards.get(id).querySelector('strong').textContent;
    intro.textContent = found.intro;
    content.replaceChildren(fileTools[id] ? csvForm(id, found) : reportForm(id, found));
    directory.hidden = true;
    workspace.hidden = false;
    if (focus) heading.focus({ preventScroll: true });
    workspace.scrollIntoView({ block: 'start' });
  }

  document.querySelector('.senz-skip')?.addEventListener('click', event => {
    if (!current) return;
    event.preventDefault();
    heading.focus();
  });
  window.addEventListener('hashchange', () => route(true));
  route(false);
})();
