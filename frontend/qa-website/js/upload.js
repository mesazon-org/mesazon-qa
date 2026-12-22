// File or sample picker, the sample list, upload sending, and image display.
// Each upload sends the raw bytes with Content-Type: application/octet-stream, plus X-File-Name,
// X-Organization-ID, and the screen's own headers. See agent-docs/features/qa-website.md, "Uploads and samples".

import { el, exchange } from './http.js';
import { fieldLabel } from './form.js';

// Byte-for-byte copies of backend/gateway/it/src/test/resources/assets-test/. A static server does not
// list folders, so the list lives here. Keys: logo, item-image, read-items, read-customers.
const SAMPLES = [
  ['organization/image-1.jpeg', 'valid JPEG', ['logo']],
  ['organization/malformed-1.png', 'PNG signature, broken image', ['logo']],
  ['catalogue/image-1.jpeg', 'valid JPEG', ['item-image', 'read-items']],
  ['catalogue/malformed-1.png', '5 bytes of text named .png', ['logo', 'item-image']],
  ['catalogue/malformed-2.png', 'PNG signature, broken image', ['item-image']],
  ['catalogue/pdf-1.pdf', 'PDF', ['read-items']],
  ['catalogue/spreadsheet-1.csv', 'CSV', ['read-items']],
  ['catalogue/spreadsheet-2.xlsx', 'XLSX', ['read-items']],
  ['catalogue/spreadsheet-3.xls', 'XLS', ['read-items']],
  ['catalogue/compressed-1.zip', 'ZIP, a type that is not accepted', ['read-items']],
  ['customer-book/image-1.jpeg', 'JPEG', ['read-customers']],
  ['customer-book/pdf-1.pdf', 'PDF', ['read-customers']],
  ['customer-book/spreadsheet-1.csv', 'CSV', ['read-customers']],
  ['customer-book/spreadsheet-2.xlsx', 'XLSX', ['read-customers']],
  ['customer-book/spreadsheet-3.xls', 'XLS', ['read-customers']],
  ['customer-book/compressed-1.zip', 'ZIP, a type that is not accepted', ['read-customers']],
  ['customer-book/image-2.webp', 'valid WEBP', ['logo', 'item-image', 'read-items', 'read-customers']],
];

// A picker offering any file from the computer, or one of this screen's samples.
// get() resolves to { name, blob }, or null when nothing is picked.
export function filePicker(key) {
  const input = el('input', { type: 'file' });
  const select = el(
    'select',
    {},
    el('option', { value: '' }, '(use the file chosen above)'),
    SAMPLES.filter(([, , on]) => on.includes(key)).map(([path, note]) => el('option', { value: path }, `samples/${path} (${note})`)),
  );
  const node = el(
    'div',
    { class: 'field picker' },
    el('label', {}, fieldLabel('File from your computer', { req: true, note: 'This file or a sample below.' }), input),
    el('label', {}, el('span', { class: 'label' }, 'Or a sample'), select),
  );
  return {
    node,
    async get() {
      if (select.value) {
        const response = await fetch(`samples/${select.value}`, { cache: 'no-store' });
        if (!response.ok) throw new Error(`The sample could not be loaded (${response.status}).`);
        return { name: select.value.split('/').pop(), blob: await response.blob() };
      }
      const file = input.files[0];
      return file ? { name: file.name, blob: file } : null;
    },
  };
}

// Sends one upload. headers: [{ name, value, field }] beyond X-File-Name. With no file picked, the
// body is empty and X-File-Name is left out, so the product's own refusal shows.
export async function sendUpload({ path, picker, headers = [], out, summary }) {
  let file;
  try {
    file = await picker.get();
  } catch (error) {
    out.replaceChildren(el('p', { class: 'notice' }, error.message));
    return { sent: false, ok: false };
  }
  const fileHeader = file ? [{ name: 'X-File-Name', value: file.name, field: picker.node }] : [];
  return exchange(
    {
      method: 'POST',
      path,
      auth: 'bearer',
      org: true,
      headers: [...fileHeader, ...headers],
      file: file ?? { name: '(no file picked)', blob: new Blob([]) },
    },
    out,
    { summary },
  );
}

// Draws a picture from a returned link. The storage mock's host is not reachable from the browser,
// so a leading http://s3:9090/ is swapped for /s3/ for drawing only; the text shows the link as returned.
export function picture(url) {
  if (typeof url !== 'string' || url === '') return el('p', { class: 'empty' }, '(no picture)');
  const src = url.startsWith('http://s3:9090/') ? `/s3/${url.slice('http://s3:9090/'.length)}` : url;
  return el('div', {}, el('img', { class: 'picture', src, alt: 'Picture from the returned link' }), el('p', { class: 'hint' }, url));
}
