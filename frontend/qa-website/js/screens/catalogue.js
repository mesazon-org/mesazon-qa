// Area 7: Catalogue. Uses Catalogue unchanged. Every request carries the selected organization ID.
// Price amounts and selling-unit numbers are number boxes: a plain decimal is sent with exactly the typed digits.

import { el, exchange, renderData } from '../http.js';
import {
  choice,
  currentValues,
  idBox,
  link,
  list,
  makeForm,
  map,
  needLegend,
  number,
  object,
  query,
  resultArea,
  scalarList,
  sibling,
  submit,
  text,
} from '../form.js';
import { goTo, memory } from '../session.js';
import { filePicker, picture, sendUpload } from '../upload.js';

const ITEM = '/catalogue/item';
const CURRENCIES = ['EUR', 'USD', 'GBP'];
const ITEM_STATUSES = ['Active', 'Inactive'];
const VARIANT_STATUSES = ['Active', 'Inactive', 'OutOfStock'];
const UNITS = ['Piece', 'Pack', 'Box', 'Bag', 'Bottle', 'Can', 'Jar', 'Gram', 'Kilogram', 'Millilitre', 'Litre', 'Millimetre', 'Centimetre', 'Metre', 'SquareMetre'];
const PER_UNITS = ['Bag', 'Bottle', 'Can', 'Jar', 'Piece'];
const UNIT_SIZES = ['Gram', 'Kilogram', 'Millilitre', 'Litre', 'Millimetre', 'Centimetre', 'Metre', 'SquareMetre'];

const enc = encodeURIComponent;

const uniqueness = (pairs) => ({ method: 'GET', path: `${ITEM}/uniqueness`, query: query(pairs), auth: 'bearer', org: true });

// Check name: the name, plus the item's ID on an edit.
const nameCheck = (itemID) => ({ label: 'Check name', request: (name) => uniqueness([['name', name], ['catalogueItemID', itemID?.()]]) });

// Check SKU or label: the value, plus the item's and the variant's IDs on an edit.
const variantCheck = (key, itemID, existing) => ({
  label: key === 'sku' ? 'Check SKU' : 'Check label',
  request: (value, control) =>
    uniqueness([
      [key, value],
      ['catalogueItemID', itemID?.()],
      ['catalogueItemVariantID', existing ? sibling(control, 'catalogueItemVariantID') : undefined],
    ]),
});

const sellingUnit = (options = {}) =>
  object(
    'sellingUnit',
    'Selling unit',
    [
      object('quantity', 'Quantity', [number('value', 'Value', { req: true }), choice('unit', 'Unit', UNITS, { req: true })], { req: true }),
      object('perUnit', 'Per unit', [number('value', 'Value', { req: true }), choice('unit', 'Unit', PER_UNITS, { req: true })]),
      object('unitSize', 'Unit size', [number('value', 'Value', { req: true }), choice('unit', 'Unit', UNIT_SIZES, { req: true })]),
    ],
    options,
  );

// A variant row. On an edit, existing rows carry their variant ID and may clear nullable fields.
function variantFields(itemID, existing) {
  const fields = [
    text('sku', 'SKU', { clear: existing, check: variantCheck('sku', itemID, existing) }),
    text('label', 'Label', { clear: existing, check: variantCheck('label', itemID, existing) }),
    text('description', 'Description', { clear: existing }),
    map('attributes', 'Attributes'),
    object('price', 'Price', [number('amount', 'Amount', { req: true }), choice('currency', 'Currency', CURRENCIES, { req: true })], { clear: existing }),
    number('vatRate', 'VAT rate', { clear: existing, note: 'At most 2 decimal places.' }),
    sellingUnit(existing ? {} : { req: true }),
  ];
  return existing ? [text('catalogueItemVariantID', 'Variant ID', { req: true }), ...fields, choice('status', 'Status', VARIANT_STATUSES)] : fields;
}

// Items: every item on open, with Reload, and Show only chosen for a picked set.
function items(view) {
  const out = resultArea();
  const data = el('div');
  const load = async (ids) => {
    data.replaceChildren();
    const result = await exchange(
      { method: 'GET', path: `${ITEM}/summary`, query: (ids ?? []).map((id) => ['catalogueItemIDs', id]), auth: 'bearer', org: true },
      out,
      { summary: (r) => (r.ok && Array.isArray(r.json?.catalogueItemSummaries) ? `${r.json.catalogueItemSummaries.length} items` : undefined) },
    );
    const rows = result.ok && Array.isArray(result.json?.catalogueItemSummaries) ? result.json.catalogueItemSummaries : null;
    if (!rows) return;
    data.replaceChildren(
      el(
        'table',
        { class: 'records' },
        el('tr', {}, el('th', {}, 'Image'), el('th', {}, 'Name'), el('th', {}, 'Status'), el('th', {}, 'Variants'), el('th', {}, 'Item ID'), el('th', {}, '')),
        rows.map((item) =>
          el(
            'tr',
            {},
            el('td', {}, picture(item.imageNormalizedUrl)),
            el('td', {}, item.name),
            el('td', {}, item.status),
            el('td', {}, renderData(item.variants)),
            el('td', {}, item.catalogueItemID),
            el(
              'td',
              {},
              link('item', 'Open', { id: item.catalogueItemID }),
              ' ',
              el('button', { type: 'button', onclick: () => chosen.controls.catalogueItemIDs.addRow({ catalogueItemID: item.catalogueItemID }) }, 'Choose'),
            ),
          ),
        ),
      ),
    );
  };
  // The chosen IDs repeat the catalogueItemIDs key once per ID in the address.
  const chosen = makeForm([scalarList('catalogueItemIDs', 'Chosen item IDs', text('catalogueItemID', 'Item ID'), { addLabel: 'Add ID' })], 'Show only chosen', () =>
    load(chosen.collect().catalogueItemIDs ?? []),
  { legend: false });
  view.append(
    el('p', {}, el('button', { type: 'button', onclick: () => load() }, 'Reload'), ' ', link('add-item', 'Add item'), ' · ', link('read-items', 'Read items from a file')),
    chosen.node,
    out,
    data,
  );
  load();
}

function addItem(view) {
  const out = resultArea();
  const form = makeForm(
    [
      text('name', 'Name', { req: true, check: nameCheck() }),
      text('description', 'Description'),
      list('variants', 'Variants', variantFields(undefined, false), { addLabel: 'Add variant' }),
    ],
    'Add item',
    async () => {
      const result = await submit(form, out, { method: 'POST', path: ITEM, auth: 'bearer', org: true }, {
        summary: (r) => (r.ok && r.json ? `Added item ${r.json.catalogueItemID}` : undefined),
      });
      if (result.ok && result.json) {
        out.append(el('p', {}, link('item', 'Open the new item', { id: result.json.catalogueItemID }), ' · ', link('upload-item-image', 'Upload its image', { id: result.json.catalogueItemID })));
      }
    },
  );
  view.append(form.node, out);
}

// Item: one item, with Edit, Upload image, Archive item and Archive variant.
function item(view, params) {
  const out = resultArea();
  const actionOut = resultArea();
  const data = el('div');
  const id = idBox('Item ID', params.get('id'));
  const variantID = idBox('Variant ID', '', { req: true, note: 'For Archive variant only.' });
  const load = async () => {
    data.replaceChildren();
    const result = await exchange({ method: 'GET', path: `${ITEM}/${enc(id.get())}`, auth: 'bearer', org: true }, out, {
      summary: (r) => (r.ok && r.json ? `Item ${r.json.name} (${r.json.catalogueItemID})` : undefined),
    });
    if (result.ok && result.json) {
      memory.records.item = { id: id.get(), text: result.text, json: result.json };
      const variants = Array.isArray(result.json.variants) ? result.json.variants : [];
      data.replaceChildren(
        el('h2', {}, 'Image'),
        picture(result.json.imageNormalizedUrl),
        el('h2', {}, 'Variants'),
        el('p', {}, variants.map((v) => el('button', { type: 'button', onclick: () => {
              variantID.input.value = v.catalogueItemVariantID;
            } }, `Pick ${v.sku ?? v.label ?? v.catalogueItemVariantID}`))),
        el('h2', {}, 'Details'),
        renderData(result.json),
      );
    }
  };
  const archiveItem = () =>
    exchange({ method: 'PUT', path: `${ITEM}/${enc(id.get())}/archive`, auth: 'bearer', org: true }, actionOut, { summary: (r) => (r.ok ? 'Item archived.' : undefined) });
  const archiveVariant = () =>
    exchange({ method: 'PUT', path: `${ITEM}/${enc(id.get())}/variant/${enc(variantID.get())}/archive`, auth: 'bearer', org: true }, actionOut, {
      summary: (r) => (r.ok ? 'Variant archived.' : undefined),
    });
  view.append(
    id.node,
    el(
      'p',
      {},
      el('button', { type: 'button', onclick: load }, 'Reload'),
      ' ',
      el('button', { type: 'button', onclick: () => goTo('edit-item', { id: id.get() }) }, 'Edit'),
      ' ',
      el('button', { type: 'button', onclick: () => goTo('upload-item-image', { id: id.get() }) }, 'Upload image'),
      ' ',
      el('button', { type: 'button', onclick: archiveItem }, 'Archive item'),
    ),
    variantID.node,
    el('p', {}, el('button', { type: 'button', onclick: archiveVariant }, 'Archive variant')),
    actionOut,
    out,
    data,
  );
  if (id.get() !== '') load();
}

// Edit item: starts empty; only what is typed or ticked is sent.
function editItem(view, params) {
  const out = resultArea();
  const id = idBox('Item ID', params.get('id'));
  const form = makeForm(
    [
      text('name', 'Name', { check: nameCheck(id.get) }),
      text('description', 'Description', { clear: true }),
      choice('status', 'Status', ITEM_STATUSES),
      list('variantsUpdate', 'Change variants', variantFields(id.get, true), { addLabel: 'Add variant change' }),
      list('variantsInsert', 'Add variants', variantFields(id.get, false), { addLabel: 'Add variant' }),
    ],
    'Save item',
    async () => {
      await submit(form, out, { method: 'PUT', path: `${ITEM}/${enc(id.get())}`, auth: 'bearer', org: true }, {
        summary: (r) => (r.ok ? 'Item updated.' : undefined),
      });
    },
  );
  const record = memory.records.item?.id === id.get() ? memory.records.item : null;
  const variants = Array.isArray(record?.json?.variants) ? record.json.variants : [];
  const picker = variants.length
    ? el(
        'p',
        {},
        variants.map((v) =>
          el('button', { type: 'button', onclick: () => form.controls.variantsUpdate.addRow({ catalogueItemVariantID: v.catalogueItemVariantID }) }, `Change ${v.sku ?? v.label ?? v.catalogueItemVariantID}`),
        ),
      )
    : '';
  view.append(currentValues(record, link('item', 'Item', { id: id.get() })), picker, id.node, form.node, out);
}

function uploadItemImage(view, params) {
  const out = resultArea();
  const id = idBox('Item ID', params.get('id'));
  const picker = filePicker('item-image');
  const send = async (event) => {
    event.preventDefault();
    await sendUpload({
      path: '/catalogue/file/upload/image/item',
      picker,
      // An empty item ID box is left out, like any empty box.
      headers: id.get() === '' ? [] : [{ name: 'X-Catalogue-Item-ID', value: id.get(), field: id.node }],
      out,
      summary: (r) => (r.ok ? 'Image uploaded. Open the item or Items to see it.' : undefined),
    });
  };
  view.append(
    el('form', { class: 'action', onsubmit: send }, needLegend(), id.node, picker.node, el('button', { type: 'submit', class: 'primary' }, 'Upload image')),
    out,
    link('item', 'Item', { id: id.get() }),
  );
}

export const screens = {
  items,
  'add-item': addItem,
  item,
  'edit-item': editItem,
  'upload-item-image': uploadItemImage,
};
