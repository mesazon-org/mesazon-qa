// The tab session, the session bar with its four buttons, and the next-screen rules.
// The session is kept in sessionStorage (this browser tab only) and changes only after a 2xx,
// through the actions in agent-docs/features/qa-website.md "Session". Nothing renews it automatically.

import { el, exchange } from './http.js';

const KEY = 'mesazon-qa-session';

// Held only in memory, never in storage: the reset-password token, and the last record each data
// screen read, which its edit form shows as current values.
export const memory = { resetPasswordToken: null, records: {} };

function empty() {
  return {
    accessToken: null,
    refreshToken: null,
    email: null,
    organizations: [],
    selectedOrganizationID: null,
    otp: {},
  };
}

export function current() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(KEY));
    return stored && typeof stored === 'object' ? { ...empty(), ...stored } : empty();
  } catch {
    return empty();
  }
}

// Applies one session change and redraws the bar.
export function update(change) {
  const session = current();
  change(session);
  sessionStorage.setItem(KEY, JSON.stringify(session));
  renderBar();
}

export function clear() {
  sessionStorage.removeItem(KEY);
  memory.resetPasswordToken = null;
  memory.records = {};
  renderBar();
}

// Starts a session from a sign-up verification or a sign-in answer.
export function start(answer, email, organizations) {
  update((session) => {
    Object.assign(session, empty(), {
      accessToken: answer.accessToken,
      refreshToken: answer.refreshToken,
      email,
      organizations: organizations.map(({ organizationID, name, slug, userRole }) => ({ organizationID, name, slug, userRole })),
    });
  });
}

// Set when an action opens the next screen, so that screen shows the action's result at its top.
let carry = false;

export function takeCarry() {
  const value = carry;
  carry = false;
  return value;
}

export function goTo(screen, params) {
  carry = true;
  const hash = `#/${screen}${params ? `?${new URLSearchParams(params)}` : ''}`;
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = hash;
}

// No organizations: Create organization. One: selected, then Home. Several: Choose organization.
export function organizationRule() {
  const { organizations } = current();
  if (organizations.length === 0) {
    goTo('create-organization');
  } else if (organizations.length === 1) {
    update((session) => {
      session.selectedOrganizationID = organizations[0].organizationID;
    });
    goTo('home');
  } else {
    goTo('choose-organization');
  }
}

const STAGE_SCREENS = { EmailVerified: 'password', PasswordProvided: 'details', PhoneVerification: 'phone-code' };

export function nextByStage(stage) {
  if (stage === 'PhoneVerified') organizationRule();
  else if (STAGE_SCREENS[stage]) goTo(STAGE_SCREENS[stage]);
}

export function selectedOrganization() {
  const session = current();
  return session.organizations.find((org) => org.organizationID === session.selectedOrganizationID);
}

// ---- Session bar ----

let barResult;
let orgEditor;

function renderBar() {
  const session = current();
  const org = selectedOrganization();
  const text = (id, value) => {
    document.getElementById(id).textContent = value || '—';
  };
  text('session-email', session.email);
  if (org) text('session-organization', `${org.name} (${org.organizationID})`);
  else text('session-organization', session.selectedOrganizationID);
  text('session-role', org?.userRole);
}

async function refreshToken() {
  const { refreshToken: token } = current();
  const result = await exchange({ method: 'POST', path: '/token/refresh', auth: 'none', json: token ? { refreshToken: token } : {} }, barResult, {
    summary: (r) => (r.ok ? 'Session renewed.' : 'The session is unchanged.'),
  });
  if (result.ok && result.json) {
    update((session) => {
      session.accessToken = result.json.accessToken;
      session.refreshToken = result.json.refreshToken;
    });
  }
}

function toggleOrgEditor() {
  if (!orgEditor.hidden) {
    orgEditor.hidden = true;
    return;
  }
  orgEditor.querySelector('input').value = current().selectedOrganizationID ?? '';
  orgEditor.hidden = false;
  orgEditor.querySelector('input').focus();
}

function saveOrgID(event) {
  event.preventDefault();
  const typed = orgEditor.querySelector('input').value;
  update((session) => {
    session.selectedOrganizationID = typed;
  });
  orgEditor.hidden = true;
}

export function initBar() {
  const bar = document.getElementById('session-bar');
  orgEditor = el(
    'form',
    { class: 'org-editor', hidden: true, onsubmit: saveOrgID },
    el('label', {}, 'Organization ID ', el('input', { type: 'text', autocomplete: 'off', spellcheck: false, size: 40 })),
    el('button', { type: 'submit' }, 'Set'),
    el('button', { type: 'button', onclick: () => (orgEditor.hidden = true) }, 'Cancel'),
  );
  barResult = el('div', { class: 'bar-result' });
  bar.append(orgEditor, barResult);
  document.getElementById('session-refresh-token').addEventListener('click', refreshToken);
  document.getElementById('session-clear').addEventListener('click', () => {
    clear();
    barResult.replaceChildren(el('p', {}, 'Session cleared.'));
  });
  document.getElementById('session-switch-organization').addEventListener('click', () => goTo('choose-organization'));
  document.getElementById('session-edit-organization-id').addEventListener('click', toggleOrgEditor);
  renderBar();
}
