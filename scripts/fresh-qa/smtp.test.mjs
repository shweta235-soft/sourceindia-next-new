import test from 'node:test';
import assert from 'node:assert/strict';
import {otpFrom} from './smtp.mjs';

const mail = (body, headers = 'Subject: QA') => ({
  rcpt: ['RCPT TO:<buyer@qa.invalid>'],
  raw: headers + '\r\n\r\n' + body,
});

test('OTP length is specific to the workflow and recipient matching is exact', () => {
  const messages = [mail('1234')];
  assert.equal(otpFrom(messages, 'Buyer@qa.invalid', 0, 4), '1234');
  assert.throws(() => otpFrom(messages, 'buyer@qa.invalid'));
  assert.throws(() => otpFrom(messages, 'uyer@qa.invalid', 0, 4));
  assert.throws(() => otpFrom(messages, 'buyer@qa.invalid', 1, 4));
});

test('ambiguous new mail cannot fall back to a stale OTP', () => {
  assert.throws(() => otpFrom([mail('123456'), mail('234567 345678')], 'buyer@qa.invalid'));
});

test('forwarded QA mail uses the original recipient header and decodes base64', () => {
  const messages = [mail(Buffer.from('234567').toString('base64'),
    'X-SourceIndia-QA-Original-Recipient: seller@qa.invalid\r\nContent-Transfer-Encoding: base64')];
  assert.equal(otpFrom(messages, 'seller@qa.invalid'), '234567');
  assert.throws(() => otpFrom(messages, 'buyer@qa.invalid'));
});
