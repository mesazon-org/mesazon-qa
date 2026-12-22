// Building and sending one request, the exchange record, token hiding, the
// "Show request / response" panel and the header-text notice.
// Every product value is rendered as text, never as HTML.
// See agent-docs/features/qa-website.md, "Showing answers" and "Header text the browser cannot send".

import { current } from './session.js';

export const HEADER_NOTICE = 'Your browser cannot send this text in a request header, so nothing was sent.';

const HIDDEN = '<hidden>';

// The result area of the latest finished request, so the screen an action opens can show it.
export const latest = { out: null, at: 0 };
const HIDDEN_KEYS = new Set(['accessToken', 'refreshToken', 'resetPasswordToken']);

// Creates an element. Children and text are always added as text nodes, never parsed as HTML.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

// A number typed by the tester, written into the JSON with exactly the typed digits.
export class RawNumber {
  constructor(text) {
    this.text = text;
  }
}

// Ordered object entries, sent as typed (a map's rows may repeat a key).
export class Pairs {
  constructor(pairs) {
    this.pairs = pairs;
  }
}

// Writes a request body as indented JSON text. Numbers are never passed through JavaScript Number.
export function jsonText(value, indent = '') {
  const inner = indent + '  ';
  if (value === null) return 'null';
  if (value instanceof RawNumber) return value.text;
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    return '[\n' + value.map((item) => inner + jsonText(item, inner)).join(',\n') + '\n' + indent + ']';
  }
  const pairs = value instanceof Pairs ? value.pairs : Object.entries(value);
  if (pairs.length === 0) return '{}';
  return (
    '{\n' +
    pairs.map(([key, item]) => inner + JSON.stringify(key) + ': ' + jsonText(item, inner)).join(',\n') +
    '\n' +
    indent +
    '}'
  );
}

// Re-indents JSON text without parsing any value, so every digit stays exactly as returned.
// The values of accessToken, refreshToken and resetPasswordToken become "<hidden>".
// Returns null when the text is not one JSON value; the caller then shows it unchanged.
export function reindent(text) {
  const stack = [];
  let out = '';
  let i = 0;
  let expectKey = false;
  let hideValue = false;
  let values = 0;
  const newline = () => '\n' + '  '.repeat(stack.length);
  const skipSpace = () => {
    while (i < text.length && ' \t\r\n'.includes(text[i])) i++;
  };
  while (true) {
    skipSpace();
    if (i >= text.length) break;
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      if (j >= text.length) return null;
      const token = text.slice(i, j + 1);
      i = j + 1;
      if (stack.at(-1) === '{' && expectKey) {
        let key = null;
        try {
          key = JSON.parse(token);
        } catch {
          return null;
        }
        hideValue = HIDDEN_KEYS.has(key);
        expectKey = false;
        out += token;
      } else {
        out += hideValue ? JSON.stringify(HIDDEN) : token;
        hideValue = false;
        values++;
      }
    } else if (c === '{' || c === '[') {
      hideValue = false;
      values++;
      i++;
      skipSpace();
      if (text[i] === (c === '{' ? '}' : ']')) {
        out += c === '{' ? '{}' : '[]';
        i++;
      } else {
        stack.push(c);
        expectKey = c === '{';
        out += c + newline();
      }
    } else if (c === '}' || c === ']') {
      if (stack.pop() !== (c === '}' ? '{' : '[')) return null;
      out += newline() + c;
      i++;
    } else if (c === ',') {
      if (stack.length === 0) return null;
      expectKey = stack.at(-1) === '{';
      out += ',' + newline();
      i++;
    } else if (c === ':') {
      if (stack.at(-1) !== '{') return null;
      out += ': ';
      i++;
    } else {
      let j = i;
      while (j < text.length && !',:]}{[" \t\r\n'.includes(text[j])) j++;
      if (!/^(-?\d+(\.\d+)?([eE][+-]?\d+)?|true|false|null)$/.test(text.slice(i, j))) return null;
      out += hideValue ? JSON.stringify(HIDDEN) : text.slice(i, j);
      hideValue = false;
      values++;
      i = j;
    }
    if (stack.length === 0 && values > 0) {
      skipSpace();
      return i >= text.length ? out : null;
    }
  }
  return null;
}

function showBody(text) {
  if (text === '') return '(no body)';
  return reindent(text) ?? text;
}

// Base64 of the UTF-8 bytes of "email:password". btoa alone throws on letters beyond Latin-1.
function basicToken(email, password) {
  const bytes = new TextEncoder().encode(`${email}:${password}`);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function queryText(query) {
  const parts = (query ?? []).map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

// Builds the headers before anything is sent. A header value the browser refuses is collected as a problem.
function buildHeaders(spec) {
  const headers = new Headers();
  const shown = [];
  const problems = [];
  const put = (name, value, display, field) => {
    try {
      headers.set(name, value);
      shown.push([name, display ?? headers.get(name)]);
    } catch {
      problems.push({ name, field });
    }
  };
  const session = current();
  if (spec.auth === 'basic') {
    put('Authorization', `Basic ${basicToken(spec.basic?.email ?? '', spec.basic?.password ?? '')}`, HIDDEN);
  } else if (spec.auth === 'bearer' && session.accessToken) {
    put('Authorization', `Bearer ${session.accessToken}`, HIDDEN);
  }
  if (spec.org && session.selectedOrganizationID) {
    put('X-Organization-ID', session.selectedOrganizationID, undefined, spec.orgField);
  }
  for (const header of spec.headers ?? []) put(header.name, header.value, undefined, header.field);
  if (spec.json !== undefined) put('Content-Type', 'application/json');
  if (spec.file) put('Content-Type', 'application/octet-stream');
  return { headers, shown, problems };
}

function defaultSummary(result) {
  if (!result.reached) return `Nothing reached the product: ${result.error}`;
  const status = `${result.status} ${result.statusText}`.trim();
  const json = result.json;
  if (!result.ok && json && typeof json === 'object' && typeof json.code === 'string') {
    return `${status}: ${json.code}${typeof json.message === 'string' ? ` (${json.message})` : ''}`;
  }
  return status;
}

function panel(record) {
  const lines = [`${record.method} ${record.url}`, '', 'Request headers'];
  for (const [name, value] of record.requestHeaders) lines.push(`${name}: ${value}`);
  if (record.requestHeaders.length === 0) lines.push('(none set by the website)');
  lines.push('(the browser adds its own standard headers, which a page cannot read)', '', 'Request body');
  lines.push(record.requestBody ?? '(no body)');
  lines.push('', 'Response');
  if (record.reached) {
    lines.push(`${record.status} ${record.statusText}`.trim(), '', 'Response headers');
    for (const [name, value] of record.responseHeaders) lines.push(`${name}: ${value}`);
    lines.push('', 'Response body', showBody(record.responseText));
  } else {
    lines.push(`Nothing reached the product: ${record.error}`);
  }
  return el('details', { class: 'exchange' }, el('summary', {}, 'Show request / response'), el('pre', {}, lines.join('\n')));
}

// Places the header-text notice beside the field it belongs to, or in the result area.
function showNotice(problems, out) {
  for (const problem of problems) {
    const notice = el('p', { class: 'notice' }, `${problem.name}: ${HEADER_NOTICE}`);
    if (problem.field) problem.field.append(notice);
  }
  out.replaceChildren(el('p', { class: 'notice' }, HEADER_NOTICE), ...problems.map((p) => el('p', {}, `Header: ${p.name}`)));
}

// Sends one request and renders its readable result and closed panel into `out`.
// spec: { method, path, query: [[key, value]], auth: 'none' | 'basic' | 'bearer', basic: { email, password },
//         org: boolean, orgField, headers: [{ name, value, field }], json: body value, file: { name, blob } }
// options.summary(result) returns extra readable text for a reached answer.
export async function exchange(spec, out, options = {}) {
  const fields = [spec.orgField, ...(spec.headers ?? []).map((header) => header.field)].filter(Boolean);
  for (const field of fields) for (const old of field.querySelectorAll('.notice')) old.remove();
  const built = buildHeaders(spec);
  if (built.problems.length) {
    showNotice(built.problems, out);
    return { sent: false, reached: false, ok: false };
  }
  const url = `${location.origin}${spec.path}${queryText(spec.query)}`;
  const record = { method: spec.method, url, requestHeaders: built.shown, requestBody: null };
  let body;
  if (spec.json !== undefined) {
    body = jsonText(spec.json);
    record.requestBody = reindent(body) ?? body;
  } else if (spec.file) {
    body = spec.file.blob;
    record.requestBody = `File: ${spec.file.name}\nSize: ${spec.file.blob.size} bytes\nType: ${spec.file.blob.type || '(unknown)'}`;
  }
  out.replaceChildren(el('p', { class: 'pending' }, `Sending ${spec.method} ${spec.path} …`));
  const result = { sent: true, reached: false, ok: false, status: 0, statusText: '', text: '', json: undefined };
  try {
    const response = await fetch(url, { method: spec.method, headers: built.headers, body, cache: 'no-store' });
    result.reached = true;
    result.ok = response.ok;
    result.status = response.status;
    result.statusText = response.statusText;
    result.headers = response.headers;
    result.text = await response.text();
    try {
      result.json = result.text === '' ? undefined : JSON.parse(result.text);
    } catch {
      result.json = undefined;
    }
    Object.assign(record, {
      reached: true,
      status: response.status,
      statusText: response.statusText,
      responseHeaders: [...response.headers.entries()],
      responseText: result.text,
    });
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
    Object.assign(record, { reached: false, error: result.error });
  }
  const lines = [defaultSummary(result)];
  if (result.reached && options.summary) {
    const extra = options.summary(result);
    if (extra) lines.push(...[extra].flat());
  }
  out.replaceChildren(el('div', { class: result.ok ? 'result ok' : 'result failed' }, lines.map((line) => el('p', {}, line))), panel(record));
  latest.out = out;
  latest.at = Date.now();
  return result;
}

// Readable view of parsed answer data, always as text. Numbers here may lose trailing zeros;
// the panel always shows the exact text.
export function renderData(value) {
  if (value === null || value === undefined) return el('span', { class: 'empty' }, '(none)');
  if (Array.isArray(value)) {
    if (value.length === 0) return el('span', { class: 'empty' }, '(none)');
    return el('ol', { class: 'data', start: 0 }, value.map((item) => el('li', {}, renderData(item))));
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length === 0) return el('span', { class: 'empty' }, '(none)');
    return el('ul', { class: 'data' }, entries.map(([key, item]) => el('li', {}, el('span', { class: 'key' }, `${key}: `), renderData(item))));
  }
  return el('span', {}, String(value));
}
