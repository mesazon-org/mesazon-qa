// Area 5: Organization. Uses Organization Management and the logo upload of Organization Onboarding
// unchanged. Every request here carries the selected organization ID (X-Organization-ID).

import { el, exchange, renderData } from '../http.js';
import {
  addresses,
  choice,
  currentValues,
  emails,
  link,
  list,
  makeForm,
  needLegend,
  phoneNumbers,
  resultArea,
  scalarList,
  submit,
  text,
} from '../form.js';
import { current, memory, organizationRule, update } from '../session.js';
import { filePicker, picture, sendUpload } from '../upload.js';
import { slugCheck } from './organizations.js';

const ROLES = ['Owner', 'Admin', 'User'];
const ORG = '/organization-management/organization';

// Opens with one read, and has a Reload button.
function organization(view) {
  const out = resultArea();
  const data = el('div');
  const load = async () => {
    data.replaceChildren();
    const result = await exchange({ method: 'GET', path: ORG, auth: 'bearer', org: true }, out, {
      summary: (r) => (r.ok && r.json ? `Organization ${r.json.name} (${r.json.organizationID})` : undefined),
    });
    if (result.ok && result.json) {
      memory.records.organization = { text: result.text, json: result.json };
      data.replaceChildren(el('h2', {}, 'Logo'), picture(result.json.logoUrl), el('h2', {}, 'Details and users'), renderData(result.json));
    }
  };
  view.append(
    el('p', {}, el('button', { type: 'button', onclick: load }, 'Reload'), ' ', link('edit-organization', 'Edit'), ' · ', link('upload-logo', 'Upload logo'), ' · ', link('hand-over-ownership', 'Hand over ownership'), ' · ', link('leave-organization', 'Leave'), ' · ', link('archive-organization', 'Archive organization')),
    out,
    data,
  );
  load();
}

// The users from the last Organization read, each with buttons that add a row prefilled with its ID.
function usersPicker(actions) {
  const users = memory.records.organization?.json?.users;
  if (!Array.isArray(users) || users.length === 0) return null;
  return el(
    'table',
    { class: 'records' },
    el('tr', {}, el('th', {}, 'Full name'), el('th', {}, 'Email'), el('th', {}, 'Role'), el('th', {}, 'User ID'), el('th', {}, '')),
    users.map((user) =>
      el(
        'tr',
        {},
        el('td', {}, user.fullName),
        el('td', {}, user.email),
        el('td', {}, user.userRole),
        el('td', {}, user.userID),
        el('td', {}, actions.map(([label, use]) => el('button', { type: 'button', onclick: () => use(user.userID) }, label))),
      ),
    ),
  );
}

// Starts empty; only what is typed or ticked is sent. Current values are shown above.
function editOrganization(view) {
  const out = resultArea();
  const form = makeForm(
    [
      text('name', 'Name'),
      text('slug', 'Slug', { check: slugCheck(true) }),
      text('tagline', 'Tagline', { clear: true }),
      emails({ replace: true }),
      phoneNumbers({ replace: true }),
      addresses({ replace: true }),
      text('registrationNumber', 'Registration number', { clear: true }),
      text('taxID', 'Tax ID', { clear: true }),
      text('vatID', 'VAT ID', { clear: true }),
      list('usersUpdate', 'Change roles', [text('userID', 'User ID', { req: true }), choice('userRole', 'Role', ROLES, { req: true, note: 'Admin or User.' })], {
        addLabel: 'Add role change',
      }),
      scalarList('usersArchive', 'Remove users', text('userID', 'User ID', { req: true }), { addLabel: 'Add user to remove' }),
    ],
    'Save organization',
    async () => {
      const organizationID = current().selectedOrganizationID;
      const name = form.controls.name.raw();
      const result = await submit(form, out, { method: 'PUT', path: ORG, auth: 'bearer', org: true }, {
        summary: (r) => (r.ok ? 'Organization updated.' : undefined),
      });
      if (result.ok && name !== '') {
        update((session) => {
          const org = session.organizations.find((o) => o.organizationID === organizationID);
          if (org) org.name = name;
        });
      }
    },
  );
  view.append(
    currentValues(memory.records.organization, link('organization', 'Organization')),
    usersPicker([
      ['Change role', (userID) => form.controls.usersUpdate.addRow({ userID })],
      ['Remove', (userID) => form.controls.usersArchive.addRow({ userID })],
    ]) ?? '',
    form.node,
    out,
  );
}

function uploadLogo(view) {
  const out = resultArea();
  const picker = filePicker('logo');
  const send = async (event) => {
    event.preventDefault();
    await sendUpload({
      path: '/organization-management/file/upload/image/logo',
      picker,
      out,
      summary: (r) => (r.ok ? 'Logo uploaded. Open Organization to see it.' : undefined),
    });
  };
  view.append(el('form', { class: 'action', onsubmit: send }, needLegend(), picker.node, el('button', { type: 'submit', class: 'primary' }, 'Upload logo')), out, link('organization', 'Organization'));
}

function handOverOwnership(view) {
  const out = resultArea();
  const form = makeForm([text('userID', 'New owner user ID', { req: true })], 'Hand over ownership', async () => {
    const organizationID = current().selectedOrganizationID;
    const result = await submit(form, out, { method: 'PUT', path: `${ORG}/owner`, auth: 'bearer', org: true }, {
      summary: (r) => (r.ok ? 'Ownership handed over. Your role is now Admin.' : undefined),
    });
    if (result.ok) {
      update((session) => {
        const org = session.organizations.find((o) => o.organizationID === organizationID);
        if (org) org.userRole = 'Admin';
      });
    }
  });
  view.append(usersPicker([['Use', (userID) => form.controls.userID.set(userID)]]) ?? el('p', { class: 'hint' }, 'Open Organization first to pick a user here.'), form.node, out);
}

// Leave and Archive organization: on success the organization leaves the session's list and,
// when it was the selected one, the organization rule picks again.
function removingAction(path, label, done) {
  return (view) => {
    const out = resultArea();
    const send = async () => {
      const organizationID = current().selectedOrganizationID;
      const result = await exchange({ method: 'PUT', path, auth: 'bearer', org: true }, out, { summary: (r) => (r.ok ? done : undefined) });
      if (result.ok) {
        const wasSelected = current().selectedOrganizationID === organizationID;
        update((session) => {
          session.organizations = session.organizations.filter((o) => o.organizationID !== organizationID);
          if (wasSelected) session.selectedOrganizationID = null;
        });
        if (wasSelected) organizationRule();
      }
    };
    view.append(el('p', {}, 'Acts on the selected organization in the session bar.'), el('button', { type: 'button', class: 'primary', onclick: send }, label), out);
  };
}

export const screens = {
  organization,
  'edit-organization': editOrganization,
  'upload-logo': uploadLogo,
  'hand-over-ownership': handOverOwnership,
  'leave-organization': removingAction(`${ORG}/user/leave`, 'Leave organization', 'You left the organization.'),
  'archive-organization': removingAction(`${ORG}/archive`, 'Archive organization', 'Organization archived.'),
};
