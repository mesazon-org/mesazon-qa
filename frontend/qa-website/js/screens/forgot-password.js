// Area 3: Forgot password. Uses Forgot Password unchanged. The sign-in session is not touched;
// the reset token is held only in memory and is never shown or editable.

import { exchange } from '../http.js';
import { clearErrors, mailLink, makeForm, placeErrors, resultArea, submit, text } from '../form.js';
import { current, goTo, memory, update } from '../session.js';

function forgotPassword(view) {
  const out = resultArea();
  const form = makeForm([text('email', 'Email', { req: true })], 'Send reset code', async () => {
    const result = await submit(form, out, { method: 'POST', path: '/forgot/password', auth: 'none' }, {
      summary: (r) =>
        r.ok && r.json
          ? `Code ID ${r.json.otpID}; expires in ${r.json.otpExpiresInSeconds} s; a new code can be asked for in ${r.json.otpResendInSeconds} s.`
          : undefined,
    });
    if (result.ok && result.json) {
      update((session) => {
        session.otp.forgot = { otpID: result.json.otpID };
      });
      goTo('reset-code');
    }
  });
  view.append(form.node, out);
}

function resetCode(view) {
  const out = resultArea();
  const form = makeForm([text('otpID', 'Code ID', { value: current().otp.forgot?.otpID, req: true }), text('otp', 'Code', { req: true })], 'Verify code', async () => {
    const result = await submit(form, out, { method: 'POST', path: '/forgot/password/verify-otp', auth: 'none' }, {
      summary: (r) =>
        r.ok && r.json ? `Code accepted. The reset token is held in memory for New password; it expires in ${r.json.resetPasswordTokenExpiresInSeconds} s.` : undefined,
    });
    if (result.ok && result.json) {
      memory.resetPasswordToken = result.json.resetPasswordToken;
      goTo('new-password');
    }
  });
  view.append(mailLink(), form.node, out);
}

function newPassword(view) {
  const out = resultArea();
  const form = makeForm([text('password', 'New password', { req: true })], 'Set new password', async () => {
    clearErrors(form.node);
    const body = form.collect();
    const json = memory.resetPasswordToken ? { resetPasswordToken: memory.resetPasswordToken, ...body } : body;
    const result = await exchange({ method: 'POST', path: '/forgot/password/reset', auth: 'none', json }, out, {
      summary: (r) => (r.ok ? 'Password changed. Sign in with the new password.' : undefined),
    });
    placeErrors(form.node, result, out);
    if (result.ok) {
      memory.resetPasswordToken = null;
      goTo('sign-in');
    }
  });
  const held = memory.resetPasswordToken ? 'A reset token is held in memory (hidden).' : 'No reset token is held, so none is sent.';
  view.append(form.node, out);
  form.node.prepend(held);
}

export const screens = {
  'forgot-password': forgotPassword,
  'reset-code': resetCode,
  'new-password': newPassword,
};
