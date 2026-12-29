import assert from 'node:assert/strict';
import { test } from 'node:test';
import sgMail from '@sendgrid/mail';
import twilio from 'twilio';
import { SendGridProvider } from './email/sendgridProvider';
import { Notifier } from './notifier';
import { TwilioProvider } from './sms/twilioProvider';

const email = { to: 'recipient.invalid', subject: 'test subject', text: 'test content' };
const sms = { to: 'invalid-number', body: 'test content' };

test('SendGrid rejects missing credentials or sender before sending', async () => {
  await assert.rejects(new SendGridProvider('', 'sender.invalid').send(email), /SENDGRID_API_KEY/);
  await assert.rejects(new SendGridProvider('SG.test', '').send(email), /FROM_EMAIL/);
});

test('Twilio rejects missing credentials or sender before sending', async () => {
  await assert.rejects(new TwilioProvider('', 'test', 'sender').send(sms), /TWILIO_ACCOUNT_SID/);
  await assert.rejects(new TwilioProvider('ACtest', '', 'sender').send(sms), /TWILIO_AUTH_TOKEN/);
  await assert.rejects(new TwilioProvider('ACtest', 'test', '').send(sms), /TWILIO_FROM_NUMBER/);
});

test('OTP dispatch propagates missing configuration and rejects unsupported channels', async () => {
  const notifier = new Notifier({ SENDGRID_API_KEY: ' ', TWILIO_ACCOUNT_SID: ' ' });
  await assert.rejects(notifier.sendOtp('email', email.to, 'test'), /SENDGRID_API_KEY/);
  await assert.rejects(notifier.sendOtp('sms', sms.to, 'test'), /TWILIO_ACCOUNT_SID/);
  await assert.rejects(notifier.sendOtp('other', sms.to, 'test'), {
    message: 'Unsupported notification channel',
  });
});

test('suspicious activity alerts require a configured reset link', async () => {
  const notifier = new Notifier({});
  await assert.rejects(notifier.sendSuspiciousActivityAlert(email.to, 'test', 3, 'test'), /CLIENT_URL/);
});

test('transport failures neither log nor propagate private SDK details', async (context) => {
  const logs = (['log', 'warn', 'error'] as const).map(method =>
    context.mock.method(console, method, () => {}),
  );
  const fail = async () => { throw new Error(`${email.to} ${sms.to} ${email.text}`); };
  context.mock.method(sgMail, 'setApiKey', () => {});
  context.mock.method(sgMail, 'send', fail);
  context.mock.getter(twilio.Twilio.prototype, 'messages', () => ({ create: fail }));

  await assert.rejects(new SendGridProvider('SG.test', 'sender.invalid').send(email), {
    message: 'SendGrid email submission failed',
  });
  await assert.rejects(new TwilioProvider('ACtest', 'test', 'sender').send(sms), {
    message: 'Twilio SMS submission failed',
  });
  for (const log of logs) assert.equal(log.mock.callCount(), 0);
});

test('resolved SDK calls without provider acceptance still reject', async (context) => {
  context.mock.method(sgMail, 'setApiKey', () => {});
  context.mock.method(sgMail, 'send', async () => [{ statusCode: 400 }]);
  context.mock.getter(twilio.Twilio.prototype, 'messages', () => ({
    create: async () => ({ sid: 'test', status: 'failed' }),
  }));

  await assert.rejects(new SendGridProvider('SG.test', 'sender.invalid').send(email), /did not accept/);
  await assert.rejects(new TwilioProvider('ACtest', 'test', 'sender').send(sms), /did not accept/);
});