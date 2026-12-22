// Database tab: a read-only view of every table in local_schema, so a tester can check what each
// journey stored. Reads go through the db-viewer service (PostgREST) at /db/, which rolls back every
// transaction; the web server lets only GET and HEAD through.
//   #/db            Changes: rows inserted or updated, newest first, optionally only after a mark.
//   #/db/<table>    One table: every column, newest first, with filter, order and row limit.
// Number, bigint and JSON columns are read as text, so every digit shows exactly as stored.
// Every value is rendered as text, never as HTML.

import { el, reindent } from './http.js';

const DB = '/db';
const HIDDEN = '<hidden>';
const SECRET = /password|secret/i;
const AS_TEXT = new Set(['numeric', 'bigint', 'json', 'jsonb', 'double precision', 'real']);
const MARK_KEY = 'mesazon-qa-db-mark';
const REFRESH_MS = 3000;
const CHANGES_PER_TABLE = 50;
const LIMITS = [25, 100, 500, 1000];

const prefs = { showHidden: false, autoRefresh: false };
let schema = null;
const counts = new Map();

// ---- Reading ----

function notRunning(status) {
  return status === 502 || status === 503 || status === 504;
}

// GET (or HEAD) one /db/ address. Returns { ok, status, json, total, date, error }.
async function read(path, { method = 'GET', count = false } = {}) {
  const headers = count ? { Prefer: 'count=exact' } : {};
  try {
    const response = await fetch(`${DB}${path}`, { method, headers, cache: 'no-store' });
    const range = response.headers.get('Content-Range');
    const total = range && /\/(\d+)$/.test(range) ? Number(range.split('/')[1]) : undefined;
    const text = method === 'HEAD' ? '' : await response.text();
    let json;
    try {
      json = text === '' ? undefined : JSON.parse(text);
    } catch {
      json = undefined;
    }
    let error;
    if (!response.ok) {
      error = notRunning(response.status)
        ? 'The database view is not running. Start it with: docker compose up -d db-viewer'
        : `${response.status} ${response.statusText}${json?.message ? `: ${json.message}` : ''}${json?.hint ? ` (${json.hint})` : ''}`;
    }
    return { ok: response.ok, status: response.status, json, total, date: response.headers.get('Date'), error };
  } catch (e) {
    return { ok: false, status: 0, error: `The database view could not be reached: ${e instanceof Error ? e.message : e}` };
  }
}

// The tables and their columns, from the view's own description of the schema.
async function loadSchema(force = false) {
  if (schema && !force) return { ok: true };
  const result = await read('/');
  if (!result.ok || !result.json?.definitions) return { ok: false, error: result.error ?? 'The database view sent no table list.' };
  const tables = Object.entries(result.json.definitions)
    .map(([name, def]) => {
      const required = new Set(def.required ?? []);
      const columns = Object.entries(def.properties ?? {}).map(([column, prop]) => ({
        name: column,
        format: prop.format ?? prop.type ?? '',
        pk: String(prop.description ?? '').includes('<pk/>'),
        notNull: required.has(column),
      }));
      return { name, columns };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  schema = { tables, byName: new Map(tables.map((t) => [t.name, t])) };
  return { ok: true };
}

const has = (table, column) => table.columns.some((c) => c.name === column);

// The column that puts the newest rows first.
function newestColumn(table) {
  if (has(table, 'updated_at')) return 'updated_at';
  if (has(table, 'created_at')) return 'created_at';
  if (has(table, 'installed_rank')) return 'installed_rank';
  return table.columns.find((c) => c.pk)?.name;
}

function selectList(table) {
  return table.columns.map((c) => (AS_TEXT.has(c.format) ? `${c.name}::text` : c.name)).join(',');
}

function rowKey(table, row) {
  const pk = table.columns.filter((c) => c.pk);
  const parts = (pk.length ? pk : table.columns).map((c) => `${c.name}=${row[c.name]}`);
  return `${table.name}:${parts.join('&')}`;
}

async function refreshCounts() {
  if (!schema) return;
  await Promise.all(
    schema.tables.map(async (table) => {
      const result = await read(`/${table.name}?select=${table.columns[0]?.name ?? '*'}&limit=1`, { method: 'HEAD', count: true });
      if (result.ok && result.total !== undefined) counts.set(table.name, result.total);
    }),
  );
  for (const badge of document.querySelectorAll('#menu [data-count]')) {
    const n = counts.get(badge.dataset.count);
    badge.textContent = n === undefined ? '' : String(n);
  }
}

// ---- Showing values ----

function isSecret(column) {
  return SECRET.test(column.name) && !prefs.showHidden;
}

function valueText(column, value) {
  if (value === null || value === undefined) return null;
  if (isSecret(column)) return HIDDEN;
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

// A cell: NULL in grey, long text cut short until the row is opened.
function cell(column, value) {
  const text = valueText(column, value);
  if (text === null) return el('td', { class: 'null' }, 'NULL');
  const pretty = column.format === 'json' || column.format === 'jsonb' ? (reindent(text) ?? text) : text;
  return el('td', { class: isSecret(column) ? 'secret' : undefined, title: pretty.length > 60 ? pretty : undefined }, el('span', { class: 'cell' }, pretty));
}

function when(value) {
  if (typeof value !== 'string') return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

function status(node, result, okText) {
  node.replaceChildren(
    result.ok
      ? el('div', { class: 'result ok' }, el('p', {}, okText))
      : el('div', { class: 'result failed' }, el('p', {}, result.error ?? 'The read failed.')),
  );
}

// A toolbar tick bound to one of the shared preferences.
function prefTick(key, label, onChange) {
  const box = el('input', { type: 'checkbox', checked: prefs[key] });
  box.addEventListener('change', () => {
    prefs[key] = box.checked;
    onChange();
  });
  return el('label', { class: 'tick-inline' }, box, ` ${label}`);
}

// Runs `tick` every few seconds while auto-refresh is on and `node` is on the page.
function autoRefresh(node, tick) {
  const timer = setInterval(() => {
    if (!node.isConnected) clearInterval(timer);
    else if (prefs.autoRefresh && !document.hidden) tick();
  }, REFRESH_MS);
}

// ---- Menu ----

export function menu() {
  const tables = schema?.tables ?? [];
  return [
    el(
      'section',
      { class: 'menu-area' },
      el('h2', {}, 'Database'),
      el('ul', {}, el('li', {}, el('a', { href: '#/db', 'data-table': '' }, 'Changes'))),
    ),
    el(
      'section',
      { class: 'menu-area' },
      el('h2', {}, `Tables (${tables.length})`),
      tables.length === 0
        ? el('p', { class: 'hint menu-hint' }, 'No tables read yet.')
        : el(
            'ul',
            {},
            tables.map((t) =>
              el(
                'li',
                {},
                el(
                  'a',
                  { href: `#/db/${t.name}`, 'data-table': t.name, class: 'db-link' },
                  el('span', {}, t.name),
                  el('span', { class: 'count', 'data-count': t.name }, counts.has(t.name) ? String(counts.get(t.name)) : ''),
                ),
              ),
            ),
          ),
    ),
  ];
}

export function highlight(tableName) {
  for (const link of document.querySelectorAll('#menu a[data-table]')) link.classList.toggle('current', link.dataset.table === tableName);
}

// ---- Changes ----

function getMark() {
  return sessionStorage.getItem(MARK_KEY);
}

// The mark uses the database side's clock (the Date header), so it matches the stored times.
async function setMark() {
  const result = await read('/', { method: 'HEAD' });
  const date = result.date ? new Date(result.date) : new Date();
  sessionStorage.setItem(MARK_KEY, date.toISOString());
}

async function readChanges(mark) {
  const tables = schema.tables.filter((t) => has(t, 'created_at') || has(t, 'updated_at'));
  const all = await Promise.all(
    tables.map(async (table) => {
      const order = newestColumn(table);
      const params = new URLSearchParams({ select: selectList(table), order: `${order}.desc`, limit: String(CHANGES_PER_TABLE) });
      if (mark) {
        const since = ['created_at', 'updated_at'].filter((c) => has(table, c)).map((c) => `${c}.gte.${mark}`);
        params.set('or', `(${since.join(',')})`);
      }
      const result = await read(`/${table.name}?${params}`);
      if (!result.ok) return { table, error: result.error, rows: [] };
      return { table, rows: Array.isArray(result.json) ? result.json : [] };
    }),
  );
  const errors = all.filter((r) => r.error).map((r) => `${r.table.name}: ${r.error}`);
  const changes = all.flatMap(({ table, rows }) =>
    rows.map((row) => {
      const created = row.created_at ?? null;
      const updated = row.updated_at ?? null;
      const at = updated ?? created;
      // Inserted when the row was made after the mark (or, with no mark, never changed since).
      const inserted = mark ? created !== null && Date.parse(created) >= Date.parse(mark) : updated === null || updated === created;
      return { table, row, at, time: Date.parse(at), inserted };
    }),
  );
  changes.sort((a, b) => b.time - a.time);
  return { changes, errors };
}

function changeDetails(change, fresh) {
  const { table, row } = change;
  const pk = table.columns.filter((c) => c.pk);
  const keyText = pk.map((c) => `${c.name} ${valueText(c, row[c.name]) ?? 'NULL'}`).join(', ');
  return el(
    'details',
    { class: fresh ? 'change fresh' : 'change' },
    el(
      'summary',
      {},
      el('span', { class: 'change-time' }, when(change.at)),
      el('span', { class: change.inserted ? 'change-kind inserted' : 'change-kind updated' }, change.inserted ? 'Inserted' : 'Updated'),
      el('a', { href: `#/db/${table.name}`, class: 'change-table' }, table.name),
      el('span', { class: 'change-key' }, keyText),
    ),
    el(
      'table',
      { class: 'records kv' },
      el(
        'tbody',
        {},
        table.columns.map((c) => el('tr', {}, el('th', {}, c.name, el('span', { class: 'col-format' }, c.format)), cell(c, row[c.name]))),
      ),
    ),
  );
}

function changesView(view) {
  const out = el('div');
  const list = el('div', { class: 'changes' });
  const markText = el('span', { class: 'mark-text' });
  let seen = null;

  const showMark = () => {
    const mark = getMark();
    markText.textContent = mark ? `Showing rows inserted or updated since ${when(mark)}.` : `No mark: showing the latest changes in every table (up to ${CHANGES_PER_TABLE} per table).`;
  };

  const load = async () => {
    showMark();
    const { changes, errors } = await readChanges(getMark());
    const keys = changes.map((c) => rowKey(c.table, c.row) + c.at);
    status(out, errors.length ? { ok: false, error: errors.join(' · ') } : { ok: true }, `${changes.length} changed rows · read at ${when(new Date().toISOString())}`);
    list.replaceChildren(
      ...(changes.length === 0 ? [el('p', { class: 'empty' }, 'Nothing changed yet.')] : changes.map((c, i) => changeDetails(c, seen !== null && !seen.has(keys[i])))),
    );
    seen = new Set(keys);
    refreshCounts();
  };

  view.append(
    el(
      'p',
      { class: 'hint' },
      'Press Mark now, run a journey in the Screens tab, then come back: every row the product inserted or updated after the mark is listed here, newest first. Open a row to see all its columns.',
    ),
    el(
      'div',
      { class: 'db-toolbar' },
      el('button', { type: 'button', class: 'primary-inline', onclick: async () => { await setMark(); seen = null; load(); } }, 'Mark now'),
      el('button', { type: 'button', onclick: () => { sessionStorage.removeItem(MARK_KEY); seen = null; load(); } }, 'Clear mark'),
      el('button', { type: 'button', onclick: load }, 'Refresh'),
      prefTick('autoRefresh', `Auto-refresh every ${REFRESH_MS / 1000} s`, () => {}),
      prefTick('showHidden', 'Show hidden values', load),
    ),
    el('p', {}, markText),
    out,
    list,
  );
  autoRefresh(view, load);
  load();
}

// ---- One table ----

function tableView(view, table, params) {
  const out = el('div');
  const grid = el('div', { class: 'grid-wrap' });
  const sent = el('p', { class: 'hint request-line' });
  const newest = newestColumn(table);
  let seen = null;

  const limit = el('select', {}, LIMITS.map((n) => el('option', { value: n }, `${n} rows`)));
  limit.value = params.get('limit') ?? '100';
  const orderBy = el('select', {}, el('option', { value: '' }, '(stored order)'), table.columns.map((c) => el('option', { value: c.name }, c.name)));
  orderBy.value = params.get('order') ?? newest ?? '';
  const direction = el('select', {}, el('option', { value: 'desc' }, 'newest / highest first'), el('option', { value: 'asc' }, 'oldest / lowest first'));
  direction.value = params.get('dir') ?? 'desc';
  const filterColumn = el('select', {}, el('option', { value: '' }, '(no filter)'), table.columns.map((c) => el('option', { value: c.name }, c.name)));
  filterColumn.value = params.get('col') ?? '';
  const filterOp = el('select', {}, el('option', { value: 'eq' }, 'equals'), el('option', { value: 'ilike' }, 'contains (text)'), el('option', { value: 'is.null' }, 'is NULL'));
  filterOp.value = params.get('op') ?? 'eq';
  const filterValue = el('input', { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: 'value', value: params.get('val') ?? '' });

  const query = () => {
    const q = new URLSearchParams({ select: selectList(table), limit: limit.value });
    if (orderBy.value) q.set('order', `${orderBy.value}.${direction.value}${direction.value === 'desc' ? '.nullslast' : ''}`);
    if (filterColumn.value) {
      if (filterOp.value === 'is.null') q.set(filterColumn.value, 'is.null');
      else if (filterOp.value === 'ilike') q.set(filterColumn.value, `ilike.*${filterValue.value}*`);
      else q.set(filterColumn.value, `eq.${filterValue.value}`);
    }
    return q;
  };

  // Keeps the choices in the address, so a reload or a shared link shows the same rows.
  const keepInAddress = () => {
    const p = new URLSearchParams({ limit: limit.value, order: orderBy.value, dir: direction.value });
    if (filterColumn.value) {
      p.set('col', filterColumn.value);
      p.set('op', filterOp.value);
      if (filterOp.value !== 'is.null') p.set('val', filterValue.value);
    }
    history.replaceState(null, '', `#/db/${table.name}?${p}`);
  };

  const load = async () => {
    const q = query();
    const path = `/${table.name}?${q}`;
    sent.textContent = `GET ${DB}${decodeURIComponent(path)}`;
    const result = await read(path, { count: true });
    const rows = result.ok && Array.isArray(result.json) ? result.json : null;
    status(out, result, rows ? `${rows.length} of ${result.total ?? '?'} rows shown · read at ${when(new Date().toISOString())}` : '');
    if (!rows) return grid.replaceChildren();
    if (result.total !== undefined) {
      counts.set(table.name, result.total);
      const badge = document.querySelector(`#menu [data-count="${CSS.escape(table.name)}"]`);
      if (badge) badge.textContent = String(result.total);
    }
    const keys = rows.map((row) => rowKey(table, row) + (row[newest] ?? ''));
    grid.replaceChildren(
      rows.length === 0
        ? el('p', { class: 'empty' }, 'No rows.')
        : el(
            'table',
            { class: 'records db-grid' },
            el(
              'thead',
              {},
              el(
                'tr',
                {},
                table.columns.map((c) =>
                  el('th', { title: `${c.format}${c.pk ? ', primary key' : ''}${c.notNull ? ', not null' : ''}` }, c.pk ? `🔑 ${c.name}` : c.name, el('span', { class: 'col-format' }, c.format)),
                ),
              ),
            ),
            el(
              'tbody',
              {},
              rows.map((row, i) => {
                const tr = el('tr', { class: seen !== null && !seen.has(keys[i]) ? 'fresh' : undefined }, table.columns.map((c) => cell(c, row[c.name])));
                tr.addEventListener('click', () => tr.classList.toggle('open'));
                return tr;
              }),
            ),
          ),
    );
    seen = new Set(keys);
  };

  const apply = (event) => {
    event?.preventDefault();
    seen = null;
    keepInAddress();
    load();
  };
  for (const control of [limit, orderBy, direction, filterOp]) control.addEventListener('change', apply);
  filterColumn.addEventListener('change', () => {
    if (filterColumn.value === '' || filterOp.value === 'is.null' || filterValue.value !== '') apply();
  });

  view.append(
    el('p', { class: 'hint' }, `local_schema.${table.name} · ${table.columns.length} columns · click a row to see long values in full. New rows since the last read are highlighted.`),
    el(
      'div',
      { class: 'db-toolbar' },
      el('button', { type: 'button', onclick: load }, 'Refresh'),
      limit,
      el('span', { class: 'toolbar-label' }, 'Order by'),
      orderBy,
      direction,
      prefTick('autoRefresh', `Auto-refresh every ${REFRESH_MS / 1000} s`, () => {}),
      prefTick('showHidden', 'Show hidden values', load),
    ),
    el(
      'form',
      { class: 'db-toolbar filter', onsubmit: apply },
      el('span', { class: 'toolbar-label' }, 'Filter'),
      filterColumn,
      filterOp,
      filterValue,
      el('button', { type: 'submit' }, 'Apply'),
      el('button', {
        type: 'button',
        onclick: () => {
          filterColumn.value = '';
          filterValue.value = '';
          apply();
        },
      }, 'Clear filter'),
    ),
    sent,
    out,
    grid,
  );
  autoRefresh(view, load);
  load();
}

// ---- Entry ----

// Renders the Database tab into `view`. Returns false when the schema could not be read.
export async function render(view, tableName, params) {
  const loaded = await loadSchema(!tableName);
  if (!loaded.ok) {
    view.append(
      el('h1', {}, 'Database'),
      el('div', { class: 'result failed' }, el('p', {}, loaded.error)),
      el('p', { class: 'hint' }, 'The Database tab reads through the db-viewer service. After starting it, press Retry.'),
      el('button', { type: 'button', onclick: () => window.dispatchEvent(new HashChangeEvent('hashchange')) }, 'Retry'),
    );
    return false;
  }
  if (!tableName) {
    view.append(el('h1', {}, 'Changes'));
    changesView(view);
    return true;
  }
  const table = schema.byName.get(tableName);
  if (!table) {
    view.append(el('h1', {}, 'Unknown table'), el('p', {}, `There is no table called "${tableName}" in local_schema. Pick one from the menu.`));
    return true;
  }
  view.append(el('h1', {}, table.name));
  tableView(view, table, params);
  return true;
}
