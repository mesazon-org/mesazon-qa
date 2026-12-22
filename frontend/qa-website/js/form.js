// Input rules, list sections, field-error placement by path, and Check buttons.
// The website checks nothing: it sends what was typed (agent-docs/features/qa-website.md, "Request building").
//   - An empty box is left out. A filled box is sent untrimmed.
//   - A number box holding a plain decimal is sent as a number literal with exactly the typed digits;
//     any other text is sent as the typed string.
//   - A group of boxes (such as a phone number or an address) is left out when nothing in it is filled.
//   - A list with no rows is left out; a row with nothing filled is sent as {}.
//   - "clear it" sends null; "replace this list" sends the rows as they stand, or [].
// Every field shows whether the product needs it (options.req: true = Required, otherwise Optional;
// options.note adds a short condition). The badges only inform: nothing stops a request with a
// required field empty, so the product's own refusal can still be tested.

import { el, exchange, Pairs, RawNumber, reindent } from './http.js';
import { current } from './session.js';

const PLAIN_DECIMAL = /^-?\d+(\.\d+)?$/;

const pointer = (key) => String(key).replaceAll('~', '~0').replaceAll('/', '~1');

// The Required / Optional badge and its note, read from the gateway's Smithy models and validators.
function need(options = {}) {
  const required = options.req === true;
  return [
    el('span', { class: required ? 'need required' : 'need optional' }, required ? 'Required' : 'Optional'),
    options.note && el('span', { class: 'need-note' }, options.note),
  ];
}

export const fieldLabel = (label, options) => el('span', { class: 'label' }, el('span', { class: 'label-text' }, label), need(options));

function clearTick() {
  const box = el('input', { type: 'checkbox' });
  return { box, node: el('label', { class: 'clear' }, box, ' clear it (send null)') };
}

// ---- Field descriptors. Each has `make(parent)` returning a control:
//      { node, collect(path) -> value | undefined, set(value), raw() } ----

function scalar(name, label, options, numeric) {
  return {
    name,
    make(parent) {
      const input = el(options.multiline ? 'textarea' : 'input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        inputMode: numeric ? 'decimal' : undefined,
        rows: options.multiline ? 3 : undefined,
      });
      if (options.value !== undefined && options.value !== null) input.value = options.value;
      const clear = options.clear ? clearTick() : null;
      const node = el('div', { class: 'field' }, el('label', {}, fieldLabel(label, options), input), clear?.node);
      const control = {
        node,
        input,
        parent,
        raw: () => input.value,
        set(value) {
          input.value = value ?? '';
        },
        collect(path) {
          node.dataset.path = path;
          if (clear?.box.checked) return null;
          if (input.value === '') return undefined;
          return numeric && PLAIN_DECIMAL.test(input.value) ? new RawNumber(input.value) : input.value;
        },
      };
      if (options.check) node.append(checkButton(options.check, control));
      return control;
    },
  };
}

export const text = (name, label, options = {}) => scalar(name, label, options, false);
export const number = (name, label, options = {}) => scalar(name, label, options, true);

// A yes/no tick, always sent as true or false.
export function bool(name, label) {
  return {
    name,
    make(parent) {
      const box = el('input', { type: 'checkbox' });
      const node = el('div', { class: 'field tick' }, el('label', {}, box, ` ${label}`));
      return {
        node,
        box,
        parent,
        raw: () => box.checked,
        set(value) {
          box.checked = value === true;
        },
        collect(path) {
          node.dataset.path = path;
          return box.checked;
        },
      };
    },
  };
}

// A drop-down of the product's values plus an empty choice, which sends nothing.
export function choice(name, label, values, options = {}) {
  return {
    name,
    make(parent) {
      const select = el('select', {}, el('option', { value: '' }, '(none)'), values.map((v) => el('option', { value: v }, v)));
      const clear = options.clear ? clearTick() : null;
      const node = el('div', { class: 'field' }, el('label', {}, fieldLabel(label, options), select), clear?.node);
      return {
        node,
        parent,
        raw: () => select.value,
        set(value) {
          select.value = value ?? '';
        },
        collect(path) {
          node.dataset.path = path;
          if (clear?.box.checked) return null;
          return select.value === '' ? undefined : select.value;
        },
      };
    },
  };
}

// Phone country codes offered in the drop-down. "Other" opens a box for any text, so values the
// product refuses can still be sent.
export const COUNTRY_CODES = [
  ['+357', 'Cyprus'],
  ['+44', 'United Kingdom'],
  ['+30', 'Greece'],
  ['+353', 'Ireland'],
  ['+49', 'Germany'],
  ['+33', 'France'],
  ['+39', 'Italy'],
  ['+34', 'Spain'],
  ['+1', 'United States / Canada'],
];
const OTHER = 'other';

// A country-code drop-down plus an empty choice (sends nothing) and "Other", which sends the typed text.
export function countryCode(name, label, options = {}) {
  return {
    name,
    make(parent) {
      const select = el(
        'select',
        {},
        el('option', { value: '' }, '(none)'),
        COUNTRY_CODES.map(([code, country]) => el('option', { value: code }, `${code}  ${country}`)),
        el('option', { value: OTHER }, 'Other (type it)'),
      );
      const typed = el('input', { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: 'for example +357', hidden: true });
      select.addEventListener('change', () => {
        typed.hidden = select.value !== OTHER;
        if (!typed.hidden) typed.focus();
      });
      const node = el('div', { class: 'field' }, el('label', {}, fieldLabel(label, options), el('span', { class: 'inline' }, select, typed)));
      return {
        node,
        parent,
        raw: () => (select.value === OTHER ? typed.value : select.value),
        set(value) {
          const known = value === undefined || value === null || value === '' || COUNTRY_CODES.some(([code]) => code === value);
          select.value = known ? (value ?? '') : OTHER;
          typed.value = known ? '' : value;
          typed.hidden = known;
        },
        collect(path) {
          node.dataset.path = path;
          const value = select.value === OTHER ? typed.value : select.value;
          return value === '' ? undefined : value;
        },
      };
    },
  };
}

function makeGroup(fields, parent) {
  const group = { parent, controls: {} };
  group.list = fields.map((field) => {
    const control = field.make(group);
    group.controls[field.name] = control;
    return [field.name, control];
  });
  group.collect = (path) => {
    const out = {};
    for (const [name, control] of group.list) {
      const value = control.collect(`${path}/${pointer(name)}`);
      if (value !== undefined) out[name] = value;
    }
    return out;
  };
  group.set = (values) => {
    for (const [name, value] of Object.entries(values ?? {})) group.controls[name]?.set(value);
  };
  return group;
}

// A group of boxes sent as one object; left out when nothing in it is filled.
export function object(name, label, fields, options = {}) {
  return {
    name,
    make(parent) {
      const group = makeGroup(fields, parent);
      const clear = options.clear ? clearTick() : null;
      const node = el('fieldset', { class: 'group' }, el('legend', {}, label, need(options)), group.list.map(([, c]) => c.node), clear?.node);
      return {
        node,
        parent,
        controls: group.controls,
        raw: () => undefined,
        set: group.set,
        collect(path) {
          node.dataset.path = path;
          if (clear?.box.checked) return null;
          const value = group.collect(path);
          return Object.keys(value).length ? value : undefined;
        },
      };
    },
  };
}

// A list section with add and remove buttons.
//   options.replace: a "replace this list" tick (edit forms); unticked, the list is left out.
//   options.scalar: each row is one value (the row's only field), not an object.
//   options.map: each row is a name and a value, sent as one object entry.
//   options.defaultField: a yes/no field ticked automatically in the first row the tester types in,
//   while no row is ticked and the tester has not changed any of these ticks themselves.
function listOf(name, label, rowFields, options) {
  return {
    name,
    make(parent) {
      const rows = [];
      let defaultTouched = false;
      const defaultBox = (row) => row.group.controls[options.defaultField]?.box;
      const rowsNode = el('div', { class: 'rows' });
      const tick = options.replace ? el('input', { type: 'checkbox' }) : null;
      const addRow = (values) => {
        const group = makeGroup(rowFields, parent);
        const row = { group, node: null };
        row.node = el(
          'div',
          { class: 'row' },
          group.list.map(([, c]) => c.node),
          el('button', {
            type: 'button',
            class: 'remove',
            onclick: () => {
              rows.splice(rows.indexOf(row), 1);
              row.node.remove();
            },
          }, 'Remove row'),
        );
        if (values) group.set(values);
        if (options.defaultField) {
          defaultBox(row)?.addEventListener('change', () => (defaultTouched = true));
          row.node.addEventListener('input', (event) => {
            const box = defaultBox(row);
            if (!box || event.target === box || defaultTouched || rows.some((r) => defaultBox(r)?.checked)) return;
            box.checked = true;
          });
        }
        rows.push(row);
        rowsNode.append(row.node);
        return group;
      };
      const node = el(
        'fieldset',
        { class: 'list' },
        el('legend', {}, label, need(options)),
        tick && el('label', { class: 'replace' }, tick, ' replace this list (unticked: left out, the stored list stays)'),
        rowsNode,
        el('button', { type: 'button', class: 'add', onclick: () => addRow() }, `+ ${options.addLabel ?? 'Add row'}`),
      );
      return {
        node,
        parent,
        addRow,
        raw: () => undefined,
        set(values) {
          for (const row of rows.splice(0)) row.node.remove();
          for (const value of values ?? []) addRow(value);
        },
        collect(path) {
          node.dataset.path = path;
          if (tick && !tick.checked) return undefined;
          if (rows.length === 0) return tick ? [] : undefined;
          if (options.map) {
            return new Pairs(
              rows.map(({ group, node: rowNode }) => {
                const key = group.controls.key.raw();
                const value = group.controls.value.collect(`${path}/${pointer(key)}`);
                rowNode.dataset.path = `${path}/${pointer(key)}`;
                return [key, value ?? ''];
              }),
            );
          }
          return rows.map(({ group, node: rowNode }, index) => {
            const rowPath = `${path}/${index}`;
            if (options.scalar) {
              const [[, control]] = group.list;
              return control.collect(rowPath) ?? '';
            }
            rowNode.dataset.path = rowPath;
            return group.collect(rowPath);
          });
        },
      };
    },
  };
}

export const list = (name, label, rowFields, options = {}) => listOf(name, label, rowFields, options);
export const scalarList = (name, label, field, options = {}) => listOf(name, label, [field], { ...options, scalar: true });
export const map = (name, label, options = {}) =>
  listOf(name, label, [text('key', 'Name', { req: true }), text('value', 'Value', { req: true })], { ...options, map: true, addLabel: 'Add attribute' });

// ---- Shared groups ----

export const ADDRESS_TYPES = ['Shipping', 'Billing', 'ShippingAndBilling'];

const ONE_DEFAULT = 'With any rows, exactly one must be ticked Default.';

export const phone = (name, label, options = {}) =>
  object(
    name,
    label,
    [countryCode('phoneCountryCode', 'Country code', { req: true }), text('phoneNationalNumber', 'National number', { req: true })],
    options,
  );

export const emails = (options = {}) =>
  list('emails', 'Emails', [text('email', 'Email', { req: true }), bool('isDefault', 'Default')], {
    note: ONE_DEFAULT,
    ...options,
    addLabel: 'Add email',
    defaultField: 'isDefault',
  });

export const phoneNumbers = (options = {}) =>
  list('phoneNumbers', 'Phone numbers', [phone('phoneNumber', 'Phone number', { req: true }), bool('isDefault', 'Default')], {
    note: ONE_DEFAULT,
    ...options,
    addLabel: 'Add phone number',
    defaultField: 'isDefault',
  });

export const addresses = (options = {}) =>
  list(
    'addresses',
    'Addresses',
    [
      object(
        'address',
        'Address',
        [
          text('addressLine1', 'Line 1'),
          text('addressLine2', 'Line 2'),
          text('city', 'City'),
          text('postalCode', 'Postal code'),
          text('country', 'Country'),
        ],
        { req: true, note: 'At least one of its boxes must be filled.' },
      ),
      choice('addressType', 'Address type', ADDRESS_TYPES, { req: true }),
    ],
    { note: 'None, one ShippingAndBilling, or one Shipping plus one Billing.', ...options, addLabel: 'Add address' },
  );

// ---- Forms ----

// The key to the badges, shown at the top of each form.
export function needLegend() {
  return el(
    'p',
    { class: 'need-legend' },
    el('span', { class: 'need required' }, 'Required'),
    ' the product refuses the request without it. ',
    el('span', { class: 'need optional' }, 'Optional'),
    ' may be left empty. Inside a group or row, Required applies once that group or row is sent. Nothing stops you sending with a required field empty, so refusals can be tested.',
  );
}

// A form of fields with one submit button. `onSubmit(form)` runs on the button or Enter.
// options.legend: false leaves out the badge key (for small helper forms).
export function makeForm(fields, buttonLabel, onSubmit, options = {}) {
  const group = makeGroup(fields, null);
  const node = el(
    'form',
    {
      class: 'action',
      onsubmit: (event) => {
        event.preventDefault();
        onSubmit(form);
      },
    },
    options.legend === false ? null : needLegend(),
    group.list.map(([, c]) => c.node),
    el('button', { type: 'submit', class: 'primary' }, buttonLabel),
  );
  const form = { node, controls: group.controls, set: group.set, collect: () => group.collect('') };
  return form;
}

export function clearErrors(root) {
  for (const marker of root.querySelectorAll('.field-error')) marker.remove();
}

// Shows each invalidFields path beside the input bound to exactly that path. Paths with no
// matching input are listed in the result area, never dropped. With no root, all are listed.
export function placeErrors(root, result, out) {
  const json = result.json;
  if (!json || json.code !== 'VALIDATION_ERROR' || !Array.isArray(json.invalidFields)) return;
  const bound = root ? [...root.querySelectorAll('[data-path]')] : [];
  const unmatched = [];
  for (const entry of json.invalidFields) {
    const path = String(entry?.path);
    const target = bound.find((node) => node.dataset.path === path);
    const line = `${path}: ${json.message ?? ''}`;
    if (target) target.append(el('p', { class: 'field-error' }, line));
    else unmatched.push(line);
  }
  if (unmatched.length) {
    out.querySelector('.result')?.append(
      el('p', {}, root ? 'Field paths with no matching input:' : 'Field paths:'),
      el('ul', {}, unmatched.map((line) => el('li', {}, line))),
    );
  }
}

// Sends the form's body with the given request spec and places field errors.
export async function submit(form, out, spec, options = {}) {
  clearErrors(form.node);
  const result = await exchange({ ...spec, json: form.collect() }, out, options);
  placeErrors(form.node, result, out);
  return result;
}

// ---- Check buttons ----

function uniquenessSummary(result) {
  if (!result.ok || !result.json || typeof result.json !== 'object') return undefined;
  return Object.entries(result.json)
    .filter(([key]) => /^is.*Unique$/.test(key))
    .map(([key, value]) => `${key}: ${value === true ? 'free' : value === false ? 'taken' : String(value)}`);
}

// check: { label, request(value, control) -> spec }. One press sends one request with only the
// value beside the button plus the record's identifiers; an empty box is left out.
function checkButton(check, control) {
  const out = el('div', { class: 'out check-out' });
  const button = el('button', {
    type: 'button',
    onclick: async () => {
      const value = control.raw();
      const result = await exchange(check.request(value === '' ? undefined : value, control), out, { summary: uniquenessSummary });
      placeErrors(null, result, out);
    },
  }, check.label);
  return el('div', { class: 'check' }, button, out);
}

// A sibling box's raw text in the same row or object, for Check buttons and identifiers.
export function sibling(control, name) {
  const value = control.parent?.controls[name]?.raw();
  return value === '' ? undefined : value;
}

// Builds a query from pairs, leaving out empty values.
export function query(pairs) {
  return pairs.filter(([, value]) => value !== undefined && value !== null && value !== '');
}

// ---- Screen helpers ----

export const resultArea = () => el('div', { class: 'out' });

export function mailLink() {
  return el('p', {}, 'Emailed codes arrive in MailHog: ', el('a', { href: 'http://localhost:8025', target: '_blank', rel: 'noopener noreferrer' }, 'http://localhost:8025'), '. In test mode, 123QWE is accepted too.');
}

// An editable identifier box, prefilled from the address or the last answer that gave it.
// It goes in the request address or a header, so it is required unless options say otherwise.
export function idBox(label, value, options = { req: true }) {
  const input = el('input', { type: 'text', autocomplete: 'off', spellcheck: false, size: 40, value: value ?? '' });
  return { node: el('div', { class: 'field' }, el('label', {}, fieldLabel(label, options), input)), input, get: () => input.value };
}

// The current values shown above an edit form, as the exact text the record's screen read.
export function currentValues(record, screenLink) {
  if (!record) {
    return el('section', { class: 'current' }, el('h2', {}, 'Current values'), el('p', {}, 'Open ', screenLink, ' first to see the current values here.'));
  }
  return el('section', { class: 'current' }, el('h2', {}, 'Current values'), el('pre', {}, reindent(record.text) ?? record.text));
}

export function link(screen, label, params) {
  return el('a', { href: `#/${screen}${params ? `?${new URLSearchParams(params)}` : ''}` }, label);
}

export function signedInNote() {
  return current().accessToken ? null : el('p', { class: 'hint' }, 'No session is held, so the sign-in header is left out.');
}
