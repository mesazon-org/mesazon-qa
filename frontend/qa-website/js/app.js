// Hash router, the menu of every screen, the Screens / Database tabs, and start-up.
// Every screen has its own #/… address (epic requirement 9). A screen module is loaded only when
// its screen opens, and exports `screens`: { '<screen>': (root, params) => void }.
// Addresses under #/db belong to the Database tab (js/db.js), which has its own menu of tables.

import { el, latest } from './http.js';
import { initBar, takeCarry } from './session.js';

const AREAS = [
  {
    title: 'Sign up and onboarding',
    module: 'sign-up',
    screens: [
      ['sign-up', 'Sign up'],
      ['email-code', 'Email code'],
      ['password', 'Password'],
      ['details', 'Your details'],
      ['phone-code', 'Phone code'],
    ],
  },
  { title: 'Sign in', module: 'sign-in', screens: [['sign-in', 'Sign in']] },
  {
    title: 'Forgot password',
    module: 'forgot-password',
    screens: [
      ['forgot-password', 'Forgot password'],
      ['reset-code', 'Reset code'],
      ['new-password', 'New password'],
    ],
  },
  {
    title: 'Choose or create an organization',
    module: 'organizations',
    screens: [
      ['home', 'Home'],
      ['choose-organization', 'Choose organization'],
      ['create-organization', 'Create organization'],
    ],
  },
  {
    title: 'Organization',
    module: 'organization',
    screens: [
      ['organization', 'Organization'],
      ['edit-organization', 'Edit organization'],
      ['upload-logo', 'Upload logo'],
      ['hand-over-ownership', 'Hand over ownership'],
      ['leave-organization', 'Leave'],
      ['archive-organization', 'Archive organization'],
    ],
  },
  {
    title: 'Customers',
    module: 'customers',
    screens: [
      ['customers', 'Customers'],
      ['add-person', 'Add person'],
      ['add-business', 'Add business'],
      ['customer', 'Customer'],
      ['edit-person', 'Edit person'],
      ['edit-business', 'Edit business and its contacts'],
      ['read-customers', 'Read customers from a file', 'file-reading'],
    ],
  },
  {
    title: 'Catalogue',
    module: 'catalogue',
    screens: [
      ['items', 'Items'],
      ['add-item', 'Add item'],
      ['item', 'Item'],
      ['edit-item', 'Edit item'],
      ['upload-item-image', 'Upload image'],
      ['read-items', 'Read items from a file', 'file-reading'],
    ],
  },
  {
    title: 'My account',
    module: 'account',
    screens: [
      ['profile', 'Profile'],
      ['change-name', 'Change name'],
      ['change-phone', 'Change phone number'],
      ['phone-change-code', 'Phone change code'],
      ['archive-account', 'Archive account'],
      ['archive-account-code', 'Archive account code'],
      ['change-password', 'Change password'],
      ['sign-out', 'Sign out'],
    ],
  },
];

// A screen's module is its area's, unless the entry names its own.
const SCREENS = new Map(
  AREAS.flatMap((area) => area.screens.map(([name, title, module = area.module]) => [name, { name, title, module }])),
);

// The menu, built from the same list the router uses, so every screen is reachable.
export function menuList() {
  return AREAS.map((area) =>
    el(
      'section',
      { class: 'menu-area' },
      el('h2', {}, area.title),
      el('ul', {}, area.screens.map(([name, title]) => el('li', {}, el('a', { href: `#/${name}`, 'data-screen': name }, title)))),
    ),
  );
}

function parseHash() {
  const hash = location.hash.startsWith('#/') ? location.hash.slice(2) : '';
  const [name, query = ''] = hash.split('?');
  return { name, params: new URLSearchParams(query) };
}

let renderCount = 0;
let screensMenu = null;
let menuMode = null;
// Each tab returns to the address it last showed.
const lastHash = { screens: '#/home', db: '#/db' };

function setTab(mode) {
  lastHash[mode] = location.hash;
  for (const tab of document.querySelectorAll('#tabs a')) {
    tab.classList.toggle('current', tab.dataset.tab === mode);
    tab.href = tab.dataset.tab === mode ? location.hash : lastHash[tab.dataset.tab];
  }
  document.body.classList.toggle('db-mode', mode === 'db');
}

async function routeDatabase(tableName, params, count) {
  setTab('db');
  const menu = document.getElementById('menu');
  const root = document.getElementById('screen');
  document.title = `${tableName || 'Changes'} · Database · Mesazon QA`;
  const db = await import('./db.js');
  if (count !== renderCount) return;
  if (menuMode !== 'db') {
    menu.replaceChildren(...db.menu());
    menuMode = 'db';
  }
  db.highlight(tableName);
  const view = el('div', { class: 'view wide' });
  root.replaceChildren(view);
  root.scrollTop = 0;
  await db.render(view, tableName, params);
  if (count !== renderCount) return;
  // The table list is known only once the schema is read.
  menu.replaceChildren(...db.menu());
  db.highlight(tableName);
}

async function route() {
  const { name, params } = parseHash();
  if (!name) {
    location.replace('#/home');
    return;
  }
  const count = ++renderCount;
  if (name === 'db' || name.startsWith('db/')) {
    await routeDatabase(name.slice(3), params, count);
    return;
  }
  setTab('screens');
  if (menuMode !== 'screens') {
    document.getElementById('menu').replaceChildren(...screensMenu);
    menuMode = 'screens';
  }
  const screen = SCREENS.get(name);
  for (const link of document.querySelectorAll('#menu a')) link.classList.toggle('current', link.dataset.screen === name);
  const root = document.getElementById('screen');
  if (!screen) {
    root.replaceChildren(el('h1', {}, 'Unknown screen'), el('p', {}, `There is no screen called "${name}". Pick one from the menu.`));
    return;
  }
  document.title = `${screen.title} · Mesazon QA`;
  let module;
  try {
    module = await import(`./screens/${screen.module}.js`);
  } catch {
    if (count === renderCount) root.replaceChildren(el('h1', {}, screen.title), el('p', {}, 'This screen is not built yet.'));
    return;
  }
  if (count !== renderCount) return;
  const view = el('div', { class: 'view' }, el('h1', {}, screen.title));
  root.replaceChildren(view);
  root.scrollTop = 0;
  // An action that opened this screen keeps its readable result and panel visible here.
  if (takeCarry() && latest.out && !latest.out.isConnected && Date.now() - latest.at < 5000) {
    view.append(el('section', { class: 'carried' }, el('h2', {}, 'Result of the previous action'), latest.out));
  }
  module.screens[name](view, params);
}

function start() {
  initBar();
  screensMenu = menuList();
  window.addEventListener('hashchange', route);
  route();
}

start();
