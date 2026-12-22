// Read customers from a file (Customer Book) and Read items from a file (Catalogue). Each shows the
// suggestions only and stores nothing. The local stack answers with prepared fake AI answers.

import { el, renderData } from '../http.js';
import { fieldLabel, link, needLegend, resultArea } from '../form.js';
import { filePicker, sendUpload } from '../upload.js';

const count = (value) => (Array.isArray(value) ? value.length : 0);

function reader({ key, path, back, summarize }) {
  return (view) => {
    const out = resultArea();
    const data = el('div');
    const picker = filePicker(key);
    const message = el('input', { type: 'text', autocomplete: 'off', spellcheck: false, size: 80 });
    const messageField = el('div', { class: 'field' }, el('label', {}, fieldLabel('Processing message', { note: 'Sent as X-Processing-Message.' }), message));
    const send = async (event) => {
      event.preventDefault();
      data.replaceChildren();
      // X-Processing-Message is sent only when the box is not empty.
      const headers = message.value === '' ? [] : [{ name: 'X-Processing-Message', value: message.value, field: messageField }];
      const result = await sendUpload({ path, picker, headers, out, summary: (r) => (r.ok && r.json ? summarize(r.json) : undefined) });
      if (result.ok && result.json) data.replaceChildren(el('h2', {}, 'Suggestions (not saved)'), renderData(result.json));
    };
    view.append(
      el('form', { class: 'action', onsubmit: send }, needLegend(), picker.node, messageField, el('button', { type: 'submit', class: 'primary' }, 'Read file')),
      out,
      data,
      back,
    );
  };
}

export const screens = {
  'read-customers': reader({
    key: 'read-customers',
    path: '/customer-book/file/ai/extract',
    back: link('customers', 'Customers'),
    summarize: (json) =>
      `Suggested ${count(json.individualCandidates)} people and ${count(json.businessCandidates)} businesses. Nothing was saved.`,
  }),
  'read-items': reader({
    key: 'read-items',
    path: '/catalogue/file/ai/extract',
    back: link('items', 'Items'),
    summarize: (json) => `Suggested ${count(json.candidates)} items. Nothing was saved.`,
  }),
};
