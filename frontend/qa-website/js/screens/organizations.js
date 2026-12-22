// Area 4: Choose or create an organization, and Home.

import { el } from '../http.js';
import { addresses, emails, link, makeForm, phoneNumbers, query, resultArea, submit, text } from '../form.js';
import { current, goTo, update } from '../session.js';
import { menuList } from '../app.js';

// Home: the menu of every screen.
function home(view) {
  view.append(el('p', {}, 'Every screen, by area. Screens can be opened in any order; the product decides what it accepts.'), ...menuList());
}

// The organizations from the sign-in answer, by name and role. Picking one selects it and opens Home.
function chooseOrganization(view) {
  const { organizations, selectedOrganizationID } = current();
  if (organizations.length === 0) {
    view.append(el('p', {}, 'The session holds no organizations. '), link('create-organization', 'Create organization'));
    return;
  }
  const pick = (organizationID) => {
    update((session) => {
      session.selectedOrganizationID = organizationID;
    });
    goTo('home');
  };
  view.append(
    el(
      'table',
      { class: 'records' },
      el('tr', {}, el('th', {}, 'Name'), el('th', {}, 'Role'), el('th', {}, 'Slug'), el('th', {}, 'ID'), el('th', {}, '')),
      organizations.map((org) =>
        el(
          'tr',
          {},
          el('td', {}, org.name),
          el('td', {}, org.userRole),
          el('td', {}, org.slug),
          el('td', {}, org.organizationID),
          el('td', {}, el('button', { type: 'button', onclick: () => pick(org.organizationID) }, org.organizationID === selectedOrganizationID ? 'Selected: open Home' : 'Select')),
        ),
      ),
    ),
  );
}

export const slugCheck = (organizationScoped) => ({
  label: 'Check slug',
  request: (slug) => ({
    method: 'GET',
    path: organizationScoped ? '/organization-management/organization/uniqueness' : '/organization-management/public/organization/uniqueness',
    query: query([['slug', slug]]),
    auth: 'bearer',
    org: organizationScoped,
  }),
});

function createOrganization(view) {
  const out = resultArea();
  const form = makeForm(
    [
      text('name', 'Name', { req: true }),
      text('slug', 'Slug', { req: true, check: slugCheck(false) }),
      text('tagline', 'Tagline'),
      emails(),
      phoneNumbers(),
      addresses(),
      text('registrationNumber', 'Registration number'),
      text('taxID', 'Tax ID'),
      text('vatID', 'VAT ID'),
    ],
    'Create organization',
    async () => {
      const name = form.controls.name.raw();
      const slug = form.controls.slug.raw();
      const result = await submit(form, out, { method: 'POST', path: '/organization-management/organization', auth: 'bearer' }, {
        summary: (r) => (r.ok && r.json ? `Created organization ${r.json.organizationID}` : undefined),
      });
      if (result.ok && result.json) {
        update((session) => {
          session.organizations.push({ organizationID: result.json.organizationID, name, slug, userRole: 'Owner' });
          session.selectedOrganizationID = result.json.organizationID;
        });
        goTo('home');
      }
    },
  );
  view.append(form.node, out);
}

export const screens = {
  home,
  'choose-organization': chooseOrganization,
  'create-organization': createOrganization,
};
