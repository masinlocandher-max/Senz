const assert = require('node:assert/strict');
const test = require('node:test');
const { tools, run } = require('../components/free-tools-forms');

test('all seven form tools generate a populated preview from their sample', () => {
  assert.deepEqual(Object.keys(tools), [
    'extra-work', 'bid-readiness', 'parts-request', 'warranty-checklist', 'rental-turnover', 'lease-calendar', 'surplus-equipment',
  ]);
  for (const [id, config] of Object.entries(tools)) {
    const report = run(id, config.sample.values, config.sample.items);
    assert.equal(report.title, config.title);
    assert.ok(report.sections[0].lines.length > 0, id);
    if (config.group) assert.equal(report.items.rows.length, config.sample.items.length, id);
    assert.equal(Boolean(report.download), id === 'lease-calendar', id);
  }
});

test('extra work keeps the submitted evidence and never assumes approval', () => {
  const report = run('extra-work', { project: ' Site A ', changedWork: 'Added an equipment shelf', evidence: 'Photo 01\nJob slip 0018', bogus: 'Invented' });
  const fields = new Map(report.sections[0].lines.map(({ label, value }) => [label, value]));
  assert.equal(fields.get('Project name'), 'Site A');
  assert.equal(fields.get('Supporting references'), 'Photo 01\nJob slip 0018');
  assert.equal(fields.get('Approval status'), 'Not recorded');
  assert.doesNotMatch(JSON.stringify(report), /Invented/);
  assert.throws(() => run('extra-work', { project: 'Site A' }), /What changed\? is required/);
});

test('repeat groups keep user-provided statuses and skip truly blank rows', () => {
  const report = run('bid-readiness', { opportunity: 'Supply delivery', source: 'Notice #001' }, [
    { requirement: 'Quote', status: 'Missing' },
    {},
    { requirement: 'Product sheet', reference: 'Annex A' },
  ]);
  assert.deepEqual(report.items.columns, ['Requirement', 'Notice page or section', 'Document status']);
  assert.deepEqual(report.items.rows, [ ['Quote', '', 'Missing'], ['Product sheet', 'Annex A', 'Not recorded'] ]);
  assert.throws(() => run('warranty-checklist', { equipment: 'AC unit' }, [{ status: 'Missing' }]), /Document 1: Document or evidence is required/);
  assert.throws(() => run('rental-turnover', { property: 'Unit A', handover: 'Move-in' }, [{ room: 'Kitchen' }]), /Current observed condition is required/);
});

test('lease export is all-day, escaped, UTF-8 folded, and resistant to calendar injection', () => {
  const property = 'Townhouse, Unit A; Makati \\ Annex';
  const verified = 'I verified this date';
  const event = 'Renewal, notice; review\nBEGIN:VEVENT';
  const source = '参照'.repeat(28);
  const items = [ { event, date: '2028-02-29', verification: verified, source }, { event, date: '2028-02-29', verification: verified, source } ];
  const { download } = run('lease-calendar', { property }, items);
  assert.equal(download.filename, 'lease-deadlines.ics');
  assert.match(download.mime, /^text\/calendar/);
  assert.match(download.text, /END:VCALENDAR\r\n$/);
  assert.doesNotMatch(download.text.replace(/\r\n/g, ''), /[\r\n]/);
  assert.ok(download.text.split('\r\n').every(line => Buffer.byteLength(line) <= 75));
  const unfolded = download.text.replace(/\r\n /g, '');
  assert.equal(unfolded.match(/^BEGIN:VEVENT$/gm).length, 2);
  assert.equal(unfolded.match(/^DTSTART;VALUE=DATE:20280229$/gm).length, 2);
  assert.match(unfolded, /^SUMMARY:Renewal\\, notice\\; review\\nBEGIN:VEVENT$/m);
  assert.match(unfolded, /^DTSTAMP:\d{8}T\d{6}Z$/m);
  assert.ok(unfolded.includes(`DESCRIPTION:Townhouse\\, Unit A\\; Makati \\\\ Annex\\nReference: ${source}`));
  assert.equal(new Set(unfolded.match(/^UID:.*$/gm)).size, 2);
});

test('lease export rejects invented or invalid days and unverified dates', () => {
  const values = { property: 'Office A' };
  const entry = { event: 'Notice deadline', date: '2027-02-29', verification: 'I verified this date' };
  assert.throws(() => run('lease-calendar', values, [entry]), /must be a valid date/);
  assert.throws(() => run('lease-calendar', values, [{ ...entry, date: '2027-12-31', verification: 'Not yet verified' }]), /Verify its date/);
  assert.throws(() => run('lease-calendar', values, []), /Add at least one calendar event/);
  assert.throws(() => run('toString'), /Choose a listed free tool/);
});
