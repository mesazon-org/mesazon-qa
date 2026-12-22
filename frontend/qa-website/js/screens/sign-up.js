// Area 1: Sign up and onboarding. Uses the User Onboarding steps unchanged.

import { el, exchange } from '../http.js';
import { link, mailLink, makeForm, phone, resultArea, submit, text } from '../form.js';
import { current, goTo, nextByStage, start, update } from '../session.js';

const codeSummary = (result) =>
  result.ok && result.json
    ? `Code ID ${result.json.otpID}; expires in ${result.json.otpExpiresInSeconds} s; a new code can be asked for in ${result.json.otpResendInSeconds} s.`
    : undefined;

const stageSummary = (result) => (result.ok && result.json ? `Onboard stage: ${result.json.onboardStage}` : undefined);

function signUp(view) {
  const out = resultArea();
  const form = makeForm([text('email', 'Email', { req: true })], 'Sign up', async () => {
    const email = form.controls.email.raw();
    const result = await submit(form, out, { method: 'POST', path: '/signup/email', auth: 'none' }, { summary: codeSummary });
    if (result.ok && result.json) {
      update((session) => {
        session.otp.signUp = { otpID: result.json.otpID, email };
      });
      goTo('email-code');
    }
  });
  view.append(form.node, out);
}

function emailCode(view) {
  const out = resultArea();
  const pending = current().otp.signUp;
  const form = makeForm([text('otpID', 'Code ID', { value: pending?.otpID, req: true }), text('otp', 'Code', { req: true })], 'Verify email', async () => {
    const result = await submit(form, out, { method: 'POST', path: '/signup/verify/email', auth: 'none' }, { summary: stageSummary });
    if (result.ok && result.json) {
      start(result.json, current().otp.signUp?.email ?? null, []);
      nextByStage(result.json.onboardStage);
    }
  });
  view.append(mailLink(), form.node, out);
}

function password(view) {
  const out = resultArea();
  const form = makeForm([text('password', 'Password', { req: true })], 'Set password', async () => {
    const result = await submit(form, out, { method: 'POST', path: '/onboard/password', auth: 'bearer' }, { summary: stageSummary });
    if (result.ok && result.json) nextByStage(result.json.onboardStage);
  });
  view.append(form.node, out);
}

function details(view) {
  const out = resultArea();
  const form = makeForm([text('fullName', 'Full name', { req: true }), phone('phoneNumber', 'Phone number', { req: true })], 'Save details', async () => {
    const result = await submit(form, out, { method: 'POST', path: '/onboard/details', auth: 'bearer' }, {
      summary: (r) => [stageSummary(r), codeSummary(r)].filter(Boolean),
    });
    if (result.ok && result.json) {
      update((session) => {
        session.otp.onboardPhone = { otpID: result.json.otpID };
      });
      nextByStage(result.json.onboardStage);
    }
  });
  view.append(form.node, out);
}

// On open, looks up the waiting code, because the code check needs that code's ID.
function phoneCode(view) {
  const lookupOut = resultArea();
  const out = resultArea();
  const form = makeForm([text('otpID', 'Code ID', { value: current().otp.onboardPhone?.otpID, req: true }), text('otp', 'Code', { req: true })], 'Verify phone number', async () => {
    const result = await submit(form, out, { method: 'POST', path: '/onboard/verify/phone-number', auth: 'bearer' }, { summary: stageSummary });
    if (result.ok && result.json) nextByStage(result.json.onboardStage);
  });
  const lookup = async () => {
    const result = await exchange({ method: 'GET', path: '/onboard/verify/phone-number', auth: 'bearer' }, lookupOut, { summary: codeSummary });
    if (result.ok && result.json) {
      form.controls.otpID.set(result.json.otpID);
      update((session) => {
        session.otp.onboardPhone = { otpID: result.json.otpID };
      });
    }
  };
  view.append(
    el('h2', {}, 'Waiting code'),
    lookupOut,
    el('p', {}, el('button', { type: 'button', onclick: lookup }, 'Reload'), ' ', link('details', 'Send a new code (back to Your details)')),
    el('p', { class: 'hint' }, 'In test mode, 123QWE is accepted and no text message is sent.'),
    form.node,
    out,
  );
  lookup();
}

export const screens = {
  'sign-up': signUp,
  'email-code': emailCode,
  password,
  details,
  'phone-code': phoneCode,
};
