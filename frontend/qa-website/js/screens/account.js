// Area 8: My account. Uses User Management unchanged.

import { el, exchange, renderData } from '../http.js';
import { currentValues, link, mailLink, makeForm, phone, resultArea, submit, text } from '../form.js';
import { clear, current, goTo, memory, update } from '../session.js';

const USER = '/user-management/user';

const codeSummary = (r) =>
  r.ok && r.json
    ? `Code ID ${r.json.otpID}; expires in ${r.json.otpExpiresInSeconds} s; a new code can be asked for in ${r.json.otpResendInSeconds} s.`
    : undefined;

// Opens with one read, and has a Reload button.
function profile(view) {
  const out = resultArea();
  const data = el('div');
  const load = async () => {
    data.replaceChildren();
    const result = await exchange({ method: 'GET', path: USER, auth: 'bearer' }, out, {
      summary: (r) => (r.ok && r.json ? `Profile of ${r.json.fullName}` : undefined),
    });
    if (result.ok && result.json) {
      memory.records.profile = { text: result.text, json: result.json };
      data.replaceChildren(renderData(result.json));
    }
  };
  view.append(
    el('p', {}, el('button', { type: 'button', onclick: load }, 'Reload'), ' ', link('change-name', 'Change name'), ' · ', link('change-phone', 'Change phone number'), ' · ', link('change-password', 'Change password'), ' · ', link('archive-account', 'Archive account'), ' · ', link('sign-out', 'Sign out')),
    out,
    data,
  );
  load();
}

// An edit form: starts empty, with the current values from Profile shown above.
function changeName(view) {
  const out = resultArea();
  const form = makeForm([text('fullName', 'Full name', { req: true })], 'Change name', async () => {
    await submit(form, out, { method: 'PUT', path: USER, auth: 'bearer' }, { summary: (r) => (r.ok ? 'Name changed.' : undefined) });
  });
  view.append(currentValues(memory.records.profile, link('profile', 'Profile')), form.node, out);
}

function changePhone(view) {
  const out = resultArea();
  const form = makeForm([phone('phoneNumber', 'New phone number', { req: true })], 'Send code', async () => {
    const result = await submit(form, out, { method: 'PUT', path: `${USER}/phone-number`, auth: 'bearer' }, { summary: codeSummary });
    if (result.ok && result.json) {
      update((session) => {
        session.otp.phoneChange = { otpID: result.json.otpID };
      });
      goTo('phone-change-code');
    }
  });
  view.append(form.node, out);
}

function phoneChangeCode(view) {
  const out = resultArea();
  const form = makeForm([text('otpID', 'Code ID', { value: current().otp.phoneChange?.otpID, req: true }), text('otp', 'Code', { req: true })], 'Verify new phone number', async () => {
    await submit(form, out, { method: 'PUT', path: `${USER}/phone-number/verify`, auth: 'bearer' }, {
      summary: (r) => (r.ok ? 'Phone number changed. Open Profile to see it.' : undefined),
    });
  });
  view.append(el('p', { class: 'hint' }, 'In test mode, 123QWE is accepted and no text message is sent.'), form.node, out, link('profile', 'Profile'));
}

function archiveAccount(view) {
  const out = resultArea();
  const send = async () => {
    const result = await exchange({ method: 'PUT', path: `${USER}/archive`, auth: 'bearer' }, out, { summary: codeSummary });
    if (result.ok && result.json) {
      update((session) => {
        session.otp.archive = { otpID: result.json.otpID };
      });
      goTo('archive-account-code');
    }
  };
  view.append(el('p', {}, 'Asks for an emailed code that confirms archiving this account.'), el('button', { type: 'button', class: 'primary', onclick: send }, 'Archive account'), out);
}

// On success the session is emptied and Sign in opens.
function archiveAccountCode(view) {
  const out = resultArea();
  const form = makeForm([text('otpID', 'Code ID', { value: current().otp.archive?.otpID, req: true }), text('otp', 'Code', { req: true })], 'Confirm archive', async () => {
    const result = await submit(form, out, { method: 'PUT', path: `${USER}/archive/verify`, auth: 'bearer' }, {
      summary: (r) => (r.ok ? 'Account archived. The session was emptied.' : undefined),
    });
    if (result.ok) {
      clear();
      goTo('sign-in');
    }
  });
  view.append(mailLink(), form.node, out);
}

// On success both tokens are replaced from the answer, so the tester stays signed in.
function changePassword(view) {
  const out = resultArea();
  const form = makeForm([text('passwordOld', 'Current password', { req: true }), text('passwordNew', 'New password', { req: true })], 'Change password', async () => {
    const result = await submit(form, out, { method: 'PUT', path: `${USER}/password`, auth: 'bearer' }, {
      summary: (r) => (r.ok ? 'Password changed. The new session is kept.' : undefined),
    });
    if (result.ok && result.json) {
      update((session) => {
        session.accessToken = result.json.accessToken;
        session.refreshToken = result.json.refreshToken;
      });
    }
  });
  view.append(form.node, out, link('profile', 'Profile'));
}

// On success the session is emptied and Sign in opens.
function signOut(view) {
  const out = resultArea();
  const send = async () => {
    const result = await exchange({ method: 'PUT', path: `${USER}/sign-out`, auth: 'bearer' }, out, { summary: (r) => (r.ok ? 'Signed out.' : undefined) });
    if (result.ok) {
      clear();
      goTo('sign-in');
    }
  };
  view.append(el('button', { type: 'button', class: 'primary', onclick: send }, 'Sign out'), out);
}

export const screens = {
  profile,
  'change-name': changeName,
  'change-phone': changePhone,
  'phone-change-code': phoneChangeCode,
  'archive-account': archiveAccount,
  'archive-account-code': archiveAccountCode,
  'change-password': changePassword,
  'sign-out': signOut,
};
