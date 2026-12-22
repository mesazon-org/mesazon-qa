// Area 2: Sign in. Uses Sign In unchanged: the typed email and password go in the Basic sign-in header.

import { exchange } from '../http.js';
import { clearErrors, link, makeForm, placeErrors, resultArea, text } from '../form.js';
import { nextByStage, start } from '../session.js';

function signIn(view) {
  const out = resultArea();
  const form = makeForm([text('email', 'Email', { req: true, note: 'Sent in the Basic sign-in header.' }), text('password', 'Password', { req: true, note: 'Sent in the Basic sign-in header.' })], 'Sign in', async () => {
    clearErrors(form.node);
    form.collect(); // binds the inputs to the product's paths /email and /password
    const email = form.controls.email.raw();
    const password = form.controls.password.raw();
    const result = await exchange({ method: 'POST', path: '/signin', auth: 'basic', basic: { email, password } }, out, {
      summary: (r) =>
        r.ok && r.json
          ? `Signed in. Onboard stage: ${r.json.onboardStage}. Organizations: ${(r.json.organizations ?? []).length}.`
          : 'No session is stored.',
    });
    placeErrors(form.node, result, out);
    if (result.ok && result.json) {
      start(result.json, email, result.json.organizations ?? []);
      nextByStage(result.json.onboardStage);
    }
  });
  view.append(form.node, out, link('forgot-password', 'Forgot password'));
}

export const screens = { 'sign-in': signIn };
