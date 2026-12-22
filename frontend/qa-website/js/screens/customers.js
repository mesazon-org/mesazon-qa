// Area 6: Customers. Uses Customer Book unchanged. Every request carries the selected organization ID.

import { el, exchange, renderData } from '../http.js';
import {
  addresses,
  choice,
  currentValues,
  emails,
  idBox,
  link,
  list,
  makeForm,
  phone,
  phoneNumbers,
  query,
  resultArea,
  scalarList,
  sibling,
  submit,
  text,
} from '../form.js';
import { goTo, memory } from '../session.js';

const BOOK = '/customer-book';
const LANGUAGES = ['en', 'el', 'ru'];
const KINDS = { individual: 'Individual', business: 'Business' };

const enc = encodeURIComponent;

// Check name: the name beside the button, the form's kind, and the customer's ID on an edit.
function nameCheck(customerType, customerID) {
  return {
    label: 'Check name',
    request: (name) => ({
      method: 'GET',
      path: `${BOOK}/uniqueness`,
      query: query([['name', name], ['customerType', customerType], ['customerID', customerID?.()]]),
      auth: 'bearer',
      org: true,
    }),
  };
}

// Check a business contact's full name (Edit business only): the name, the customer's ID, and the
// contact's own ID for an existing contact.
function contactCheck(customerID, existing) {
  return {
    label: 'Check name',
    request: (name, control) => ({
      method: 'GET',
      path: `${BOOK}/uniqueness`,
      query: query([
        ['businessContactFullName', name],
        ['customerID', customerID()],
        ['customerBusinessContactID', existing ? sibling(control, 'customerBusinessContactID') : undefined],
      ]),
      auth: 'bearer',
      org: true,
    }),
  };
}

// Customers: every customer on open, with Reload, and Show only chosen for a picked set.
function customers(view) {
  const out = resultArea();
  const data = el('div');
  const show = (result) => {
    const rows = result.ok && Array.isArray(result.json?.customers) ? result.json.customers : null;
    if (!rows) return data.replaceChildren();
    data.replaceChildren(
      el(
        'table',
        { class: 'records' },
        el('tr', {}, el('th', {}, 'Name'), el('th', {}, 'Kind'), el('th', {}, 'Customer ID'), el('th', {}, '')),
        rows.map((c) =>
          el(
            'tr',
            {},
            el('td', {}, c.name),
            el('td', {}, c.customerType),
            el('td', {}, c.customerID),
            el(
              'td',
              {},
              link('customer', 'Open', { kind: String(c.customerType).toLowerCase(), id: c.customerID }),
              ' ',
              el('button', { type: 'button', onclick: () => chosen.controls.customerIDs.addRow({ customerID: c.customerID }) }, 'Choose'),
            ),
          ),
        ),
      ),
    );
  };
  const load = async (ids) => {
    const result = await exchange(
      { method: 'GET', path: `${BOOK}/summary`, query: (ids ?? []).map((id) => ['customerIDs', id]), auth: 'bearer', org: true },
      out,
      { summary: (r) => (r.ok && Array.isArray(r.json?.customers) ? `${r.json.customers.length} customers` : undefined) },
    );
    show(result);
  };
  // The chosen IDs repeat the customerIDs key once per ID in the address.
  const chosen = makeForm([scalarList('customerIDs', 'Chosen customer IDs', text('customerID', 'Customer ID'), { addLabel: 'Add ID' })], 'Show only chosen', () =>
    load(chosen.collect().customerIDs ?? []),
  { legend: false });
  view.append(
    el('p', {}, el('button', { type: 'button', onclick: () => load() }, 'Reload'), ' ', link('add-person', 'Add person'), ' · ', link('add-business', 'Add business'), ' · ', link('read-customers', 'Read customers from a file')),
    chosen.node,
    out,
    data,
  );
  load();
}

const contactFields = (check) => [text('fullName', 'Full name', { req: true, check }), text('role', 'Role'), text('email', 'Email'), phone('phoneNumber', 'Phone number')];

function addCustomer(kind) {
  return (view) => {
    const out = resultArea();
    const nameField = kind === 'individual' ? 'fullName' : 'businessName';
    const fields = [
      text(nameField, kind === 'individual' ? 'Full name' : 'Business name', { req: true, check: nameCheck(KINDS[kind]) }),
      emails(),
      phoneNumbers(),
      addresses(),
      choice('language', 'Language', LANGUAGES, { note: 'en when left out.' }),
      text('taxID', 'Tax ID'),
      text('vatID', 'VAT ID'),
    ];
    if (kind === 'business') fields.push(list('customerBusinessContacts', 'Contacts', contactFields(), { addLabel: 'Add contact' }));
    const form = makeForm(fields, kind === 'individual' ? 'Add person' : 'Add business', async () => {
      const result = await submit(form, out, { method: 'POST', path: `${BOOK}/${kind}`, auth: 'bearer', org: true }, {
        summary: (r) => (r.ok && r.json ? `Added customer ${r.json.customerID}` : undefined),
      });
      if (result.ok && result.json) out.append(el('p', {}, link('customer', 'Open the new customer', { kind, id: result.json.customerID })));
    });
    view.append(form.node, out);
  };
}

// Customer: one person or business. The address carries the kind, so the right read is chosen.
function customer(view, params) {
  const out = resultArea();
  const actionOut = resultArea();
  const data = el('div');
  const id = idBox('Customer ID', params.get('id'));
  const kind = el('select', {}, Object.keys(KINDS).map((k) => el('option', { value: k }, KINDS[k])));
  kind.value = KINDS[params.get('kind')] ? params.get('kind') : 'individual';
  const load = async () => {
    data.replaceChildren();
    const result = await exchange({ method: 'GET', path: `${BOOK}/${kind.value}/${enc(id.get())}`, auth: 'bearer', org: true }, out, {
      summary: (r) => (r.ok && r.json ? `${KINDS[kind.value]} ${r.json.fullName ?? r.json.businessName} (${r.json.customerID})` : undefined),
    });
    if (result.ok && result.json) {
      memory.records.customer = { kind: kind.value, id: id.get(), text: result.text, json: result.json };
      data.replaceChildren(renderData(result.json));
    }
  };
  const archive = async () => {
    const result = await exchange({ method: 'PUT', path: `${BOOK}/${enc(id.get())}/archive`, auth: 'bearer', org: true }, actionOut, {
      summary: (r) => (r.ok ? 'Customer archived.' : undefined),
    });
    if (result.ok) data.replaceChildren();
  };
  view.append(
    id.node,
    el('div', { class: 'field' }, el('label', {}, el('span', { class: 'label' }, 'Kind'), kind)),
    el(
      'p',
      {},
      el('button', { type: 'button', onclick: load }, 'Reload'),
      ' ',
      el('button', { type: 'button', onclick: () => goTo(kind.value === 'individual' ? 'edit-person' : 'edit-business', { id: id.get() }) }, kind.value === 'individual' ? 'Edit' : 'Edit and contacts'),
      ' ',
      el('button', { type: 'button', onclick: archive }, 'Archive'),
    ),
    actionOut,
    out,
    data,
  );
  if (id.get() !== '') load();
}

function recordFor(kind, id) {
  const record = memory.records.customer;
  return record && record.kind === kind && record.id === id ? record : null;
}

// Edit person: starts empty; only what is typed or ticked is sent.
function editPerson(view, params) {
  const out = resultArea();
  const id = idBox('Customer ID', params.get('id'));
  const form = makeForm(
    [
      text('fullName', 'Full name', { check: nameCheck('Individual', id.get) }),
      emails({ replace: true }),
      phoneNumbers({ replace: true }),
      addresses({ replace: true }),
      choice('language', 'Language', LANGUAGES),
      text('taxID', 'Tax ID', { clear: true }),
      text('vatID', 'VAT ID', { clear: true }),
    ],
    'Save person',
    async () => {
      await submit(form, out, { method: 'PUT', path: `${BOOK}/individual/${enc(id.get())}`, auth: 'bearer', org: true }, {
        summary: (r) => (r.ok ? 'Customer updated.' : undefined),
      });
    },
  );
  view.append(currentValues(recordFor('individual', id.get()), link('customer', 'Customer', { kind: 'individual', id: id.get() })), id.node, form.node, out);
}

// Edit business and its contacts: starts empty; contacts are added, changed or archived by rows.
function editBusiness(view, params) {
  const out = resultArea();
  const id = idBox('Customer ID', params.get('id'));
  const form = makeForm(
    [
      text('businessName', 'Business name', { check: nameCheck('Business', id.get) }),
      emails({ replace: true }),
      text('taxID', 'Tax ID', { clear: true }),
      text('vatID', 'VAT ID', { clear: true }),
      phoneNumbers({ replace: true }),
      addresses({ replace: true }),
      choice('language', 'Language', LANGUAGES),
      list('customerBusinessContactsInsert', 'Add contacts', contactFields(contactCheck(id.get, false)), { addLabel: 'Add contact' }),
      list(
        'customerBusinessContactsUpdate',
        'Change contacts',
        [
          text('customerBusinessContactID', 'Contact ID', { req: true }),
          text('fullName', 'Full name', { check: contactCheck(id.get, true) }),
          text('role', 'Role', { clear: true }),
          text('email', 'Email', { clear: true }),
          phone('phoneNumber', 'Phone number', { clear: true }),
        ],
        { addLabel: 'Add contact change' },
      ),
      list('customerBusinessContactsArchive', 'Archive contacts', [text('customerBusinessContactID', 'Contact ID', { req: true })], { addLabel: 'Add contact to archive' }),
    ],
    'Save business',
    async () => {
      await submit(form, out, { method: 'PUT', path: `${BOOK}/business/${enc(id.get())}`, auth: 'bearer', org: true }, {
        summary: (r) => (r.ok ? 'Customer updated.' : undefined),
      });
    },
  );
  const record = recordFor('business', id.get());
  const contacts = Array.isArray(record?.json?.customerBusinessContacts) ? record.json.customerBusinessContacts : [];
  const picker = contacts.length
    ? el(
        'table',
        { class: 'records' },
        el('tr', {}, el('th', {}, 'Contact'), el('th', {}, 'Contact ID'), el('th', {}, '')),
        contacts.map((contact) =>
          el(
            'tr',
            {},
            el('td', {}, contact.fullName),
            el('td', {}, contact.customerBusinessContactID),
            el(
              'td',
              {},
              el('button', { type: 'button', onclick: () => form.controls.customerBusinessContactsUpdate.addRow({ customerBusinessContactID: contact.customerBusinessContactID }) }, 'Change'),
              el('button', { type: 'button', onclick: () => form.controls.customerBusinessContactsArchive.addRow({ customerBusinessContactID: contact.customerBusinessContactID }) }, 'Archive'),
            ),
          ),
        ),
      )
    : '';
  view.append(currentValues(record, link('customer', 'Customer', { kind: 'business', id: id.get() })), picker, id.node, form.node, out);
}

export const screens = {
  customers,
  'add-person': addCustomer('individual'),
  'add-business': addCustomer('business'),
  customer,
  'edit-person': editPerson,
  'edit-business': editBusiness,
};
