/* Client-side report templates. No network, storage, or inferred approvals. */
(() => {
  'use strict';

  const text = (key, label, options = {}) => ({ key, label, type: 'text', ...options });
  const notes = (key, label, options = {}) => ({ key, label, type: 'textarea', ...options });
  const date = (key, label, options = {}) => ({ key, label, type: 'date', ...options });
  const select = (key, label, options, other = {}) => ({ key, label, type: 'select', options, ...other });
  const rowGroup = (label, section, addLabel, fields) => ({ label, section, addLabel, fields });
  const sample = (values, items = []) => ({ values, items });
  const status = (key, label, options) => select(key, label, options, { fallback: 'Not recorded' });

  const tools = {
    'extra-work': {
      title: 'Extra Work Report',
      intro: 'Document work outside the original scope. This draft records what you enter and does not approve or price the work.',
      section: 'Project and request',
      fields: [
        text('project', 'Project name', { required: true, placeholder: 'Example: Office fit-out' }),
        text('location', 'Site or work area', { placeholder: 'Example: Level 2, reception' }),
        date('workDate', 'Date of request or work'),
        text('requestedBy', 'Requested by', { hint: 'Enter the documented name or role, if known.' }),
        notes('originalScope', 'Original scope or reference'),
        notes('changedWork', 'What changed?', { required: true, placeholder: 'Describe the extra work or request.' }),
        notes('evidence', 'Supporting references', { hint: 'List photos, signed slips, messages, or document references. No upload is needed.' }),
        status('approval', 'Approval status', ['Not recorded', 'Pending review', 'Recorded as approved', 'Recorded as declined']),
        notes('followUp', 'Missing information or next action'),
      ],
      sample: sample({ project: 'Sample office fit-out', location: 'Level 2, reception', workDate: '2027-01-06', requestedBy: 'Site coordinator', originalScope: 'Joinery list, revision A', changedWork: 'Two additional storage cabinets requested at reception.', evidence: 'Job slip EW-01\nSite photo 06-A', approval: 'Pending review', followUp: 'Confirm the revised quantity and obtain written sign-off.' }),
    },
    'bid-readiness': {
      title: 'Bid Readiness Checklist',
      intro: 'Copy requirements from the current notice and any amendments. This checklist organizes your entries without determining eligibility.',
      section: 'Opportunity',
      fields: [
        text('opportunity', 'Bid title', { required: true }),
        text('source', 'Notice, link, or reference number', { required: true }),
        text('deadline', 'Submission deadline and time zone', { hint: 'Copy the exact deadline from the latest notice or amendment.' }),
        text('revision', 'Amendment or version checked'),
        notes('notes', 'Questions or next actions'),
      ],
      group: rowGroup('Requirement', 'Requirements to check', 'Add requirement', [
        text('requirement', 'Requirement', { required: true }),
        text('reference', 'Notice page or section'),
        status('status', 'Document status', ['Not recorded', 'Ready for review', 'Missing', 'Needs clarification']),
        text('action', 'Next action'),
      ]),
      sample: sample({ opportunity: 'Sample office supply bid', source: 'Illustrative notice NOT-001', deadline: 'January 15, 2027, 2:00 p.m. Asia/Manila', revision: 'Sample revision 1', notes: 'Recheck the current notice before submission.' }, [
        { requirement: 'Signed quotation', reference: 'Section 2', status: 'Ready for review' },
        { requirement: 'Technical specifications', reference: 'Annex A', status: 'Missing', action: 'Request approved product specifications.' },
      ]),
    },
    'parts-request': {
      title: 'Spare Parts Request',
      intro: 'Prepare a consistent request for suppliers. Ask them to verify compatibility and availability before ordering.',
      section: 'Equipment and part details',
      fields: [
        text('equipment', 'Equipment or machine', { required: true, placeholder: 'Example: Commercial chiller' }),
        text('make', 'Manufacturer or make'),
        text('model', 'Model number'),
        text('serial', 'Serial number'),
        text('part', 'Part needed', { required: true, placeholder: 'Example: Upper door gasket' }),
        text('partNumber', 'Existing part number or markings'),
        text('quantity', 'Quantity and unit'),
        notes('details', 'Measurements or reference details'),
        text('destination', 'Delivery location or collection point'),
        text('neededBy', 'Preferred delivery date or lead time'),
      ],
      template: [{ heading: 'Ask the supplier to confirm', lines: [
        { label: 'Fit', value: 'Confirm compatibility with the supplied equipment model and serial number.' },
        { label: 'Quotation', value: 'Provide the part number, brand, quantity available, price, delivery lead time, and warranty terms.' },
      ] }],
      sample: sample({ equipment: 'Sample commercial chiller', make: 'Illustrative make', model: 'MODEL-A27', serial: '000735', part: 'Upper door gasket', quantity: '2 pieces', details: 'Verify the gasket profile against the model and serial. Existing part number unknown.', destination: 'Subic, Zambales', neededBy: 'Within 10 business days, if available' }),
    },
    'warranty-checklist': {
      title: 'Warranty Claim Checklist',
      intro: 'Assemble the paperwork for one claim. Use the current manufacturer requirements and have the dealer verify the packet before filing.',
      section: 'Claim cover sheet',
      fields: [
        text('equipment', 'Product or equipment', { required: true }),
        text('manufacturer', 'Manufacturer or warranty provider'),
        text('model', 'Model number'),
        text('serial', 'Serial number'),
        text('job', 'Repair order or case reference'),
        date('serviceDate', 'Repair or inspection date'),
        notes('issue', 'Reported issue and work performed'),
        text('deadline', 'Filing deadline or manufacturer reference', { hint: 'Enter a verified deadline or the policy reference. This tool does not calculate eligibility.' }),
      ],
      group: rowGroup('Document', 'Documents to prepare', 'Add document', [
        text('document', 'Document or evidence', { required: true }),
        status('status', 'Document status', ['Not recorded', 'Ready for review', 'Missing', 'Needs clarification']),
        text('reference', 'Filename, reference, or next action'),
      ]),
      sample: sample({ equipment: 'Sample countertop appliance', manufacturer: 'Illustrative warranty provider', model: 'MODEL-W27', serial: '000943', job: 'RO-013', serviceDate: '2027-01-06', issue: 'Customer reported an intermittent control display. Service notes attached separately.' }, [
        { document: 'Repair order', status: 'Ready for review', reference: 'RO-013' },
        { document: 'Serial label photo', status: 'Ready for review', reference: 'Photo A' },
        { document: 'Proof of purchase', status: 'Missing', reference: 'Request a copy.' },
      ]),
    },
    'rental-turnover': {
      title: 'Rental Turnover Report',
      intro: 'Record what was observed during a handover. Add photo references and describe changes neutrally without assigning responsibility.',
      section: 'Handover details',
      fields: [
        text('property', 'Property or unit', { required: true }),
        select('handover', 'Report type', ['Move-in', 'Move-out'], { required: true }),
        date('walkthrough', 'Walkthrough date'),
        text('preparedBy', 'Prepared by'),
        notes('metersAndKeys', 'Meter readings, keys, or access devices'),
        notes('followUp', 'Outstanding handover items'),
      ],
      group: rowGroup('Observation', 'Room and item observations', 'Add observation', [
        text('room', 'Room or item', { required: true }),
        notes('prior', 'Earlier recorded condition'),
        notes('observed', 'Current observed condition', { required: true }),
        text('proof', 'Photo or record reference'),
      ]),
      sample: sample({ property: 'Sample Residence, Unit 3A', handover: 'Move-out', walkthrough: '2027-01-06', preparedBy: 'Sample property manager', metersAndKeys: 'Two door keys logged.' }, [
        { room: 'Kitchen counter', prior: 'Small mark near the sink noted on move-in.', observed: 'Same mark visible near the sink.', proof: 'Move-in photo 03; move-out photo 04' },
        { room: 'Living room wall', observed: 'One patch of paint discoloration noted.', proof: 'Move-out photo 09' },
      ]),
    },
    'lease-calendar': {
      title: 'Lease Deadline Calendar',
      intro: 'Export verified dates as all-day calendar events. This tool does not interpret your lease, compute notice periods, or send reminders.',
      section: 'Calendar details',
      fields: [
        text('property', 'Property or lease reference', { required: true }),
      ],
      group: rowGroup('Calendar event', 'Dates to add', 'Add date', [
        text('event', 'Event name', { required: true, placeholder: 'Example: Renewal notice due' }),
        date('date', 'Verified calendar date', { required: true }),
        select('verification', 'Date confirmed?', ['I verified this date', 'Not yet verified'], { required: true }),
        text('source', 'Lease page or amendment reference'),
      ]),
      sample: sample({ property: 'Sample lease, Unit 3A' }, [
        { event: 'Sample renewal notice due', date: '2027-06-01', verification: 'I verified this date', source: 'Illustrative amendment, page 2' },
      ]),
    },
    'surplus-equipment': {
      title: 'Surplus Equipment Sale Sheet',
      intro: 'Build a shareable equipment list using the condition, price, and pickup information you supply. The report does not appraise equipment.',
      section: 'Sale information',
      fields: [
        text('sale', 'Sale or lot name', { required: true }),
        text('pickup', 'Pickup location or terms'),
        text('contact', 'Public contact or inquiry method', { hint: 'Only enter information you intend to share with buyers.' }),
        notes('saleNotes', 'Availability, payment, or collection notes'),
      ],
      group: rowGroup('Equipment item', 'Equipment available', 'Add equipment', [
        text('item', 'Item name', { required: true }),
        text('model', 'Brand and model'),
        text('quantity', 'Quantity'),
        notes('condition', 'Condition and known defects'),
        text('price', 'Asking price or contact for price', { hint: 'Include the currency if you enter a price.' }),
        text('photo', 'Photo reference or link'),
      ]),
      sample: sample({ sale: 'Sample storeroom clearance', pickup: 'Pickup by appointment, Olongapo', saleNotes: 'Contact the seller before collection.' }, [
        { item: 'Stainless worktable', model: 'Model not recorded', quantity: '1', condition: 'Used; visible wear on the top surface.', price: 'Ask for price', photo: 'Photo 01' },
        { item: 'Utility shelving', quantity: '2', condition: 'Used; one shelf panel is missing.', price: 'Ask for price', photo: 'Photo 02' },
      ]),
    },
  };

  function input(value) {
    return (typeof value === 'string' || typeof value === 'number') ? String(value).trim() : '';
  }

  function validDate(value) {
    if (!/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
    const day = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(day.valueOf()) && day.toISOString().slice(0, 10) === value;
  }

  function validate(fields, values, context = '') {
    const clean = {};
    for (const field of fields) {
      const value = input(values?.[field.key]);
      if (field.required && !value) throw new Error(`${context}${field.label} is required.`);
      if (value && field.type === 'date' && !validDate(value)) throw new Error(`${context}${field.label} must be a valid date.`);
      if (value && field.options && !field.options.includes(value)) throw new Error(`${context}Choose a listed option for ${field.label.toLowerCase()}.`);
      clean[field.key] = value || field.fallback || '';
    }
    return clean;
  }

  function escapeIcs(value) {
    return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[,;]/g, '\\$&').replace(/[\u0000-\u001f\u007f]/g, ' ');
  }

  function foldIcs(line) {
    const encoder = new TextEncoder();
    let folded = '';
    let bytes = 0;
    for (const character of line) {
      const size = encoder.encode(character).length;
      if (bytes + size > 75) {
        folded += '\r\n ';
        bytes = 1;
      }
      folded += character;
      bytes += size;
    }
    return folded;
  }

  function hash(value, start) {
    let result = start;
    for (let index = 0; index < value.length; index += 1) {
      result = Math.imul(result ^ value.charCodeAt(index), 0x01000193);
    }
    return (result >>> 0).toString(16).padStart(8, '0');
  }

  function leaseCalendar(property, items) {
    const issued = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SENZ//Free Lease Deadline Calendar//EN', 'CALSCALE:GREGORIAN'];
    items.forEach((item, index) => {
      if (item.verification !== 'I verified this date') {
        throw new Error(`Calendar event ${index + 1}: Verify its date or remove the event before exporting.`);
      }
      const key = JSON.stringify([property, item.event, item.date, item.source]);
      const uid = `${hash(key, 0x811c9dc5)}${hash(key, 0x9e3779b9)}-${index + 1}@senzpr.com`;
      const details = item.source ? `${property}\nReference: ${item.source}` : property;
      lines.push('BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${issued}`, `DTSTART;VALUE=DATE:${item.date.replace(/-/g, '')}`, `SUMMARY:${escapeIcs(item.event)}`, `DESCRIPTION:${escapeIcs(details)}`, 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return { filename: 'lease-deadlines.ics', mime: 'text/calendar;charset=utf-8', text: `${lines.map(foldIcs).join('\r\n')}\r\n` };
  }

  function run(id, values = {}, items = []) {
    if (!Object.prototype.hasOwnProperty.call(tools, id)) throw new Error('Choose a listed free tool.');
    const config = tools[id];
    const clean = validate(config.fields, values);
    const lines = config.fields.flatMap(field => clean[field.key] ? [{ label: field.label, value: clean[field.key] }] : []);
    const result = { title: config.title, sections: [{ heading: config.section, lines }, ...(config.template || [])] };
    if (config.group) {
      const fields = config.group.fields;
      const entered = Array.isArray(items) ? items.filter(row => fields.some(field => input(row?.[field.key]))) : [];
      if (!entered.length) throw new Error(`Add at least one ${config.group.label.toLowerCase()}.`);
      const entries = entered.map((row, index) => validate(fields, row, `${config.group.label} ${index + 1}: `));
      // Leave optional columns out only when they are empty across the whole report.
      const shown = fields.filter(field => entries.some(row => row[field.key]));
      result.items = { heading: config.group.section, columns: shown.map(field => field.label), rows: entries.map(row => shown.map(field => row[field.key])) };
      if (id === 'lease-calendar') result.download = leaseCalendar(clean.property, entries);
    }
    return result;
  }

  const api = { tools, run };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.SenzFreeToolsForms = api;
})();
