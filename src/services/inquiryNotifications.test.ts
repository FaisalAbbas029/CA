import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInquiryNotificationText,
  buildWhatsAppFallbackUrl,
  notifyBusinessOfInquiry,
} from './inquiryNotifications.ts';

const whatsappKeys = [
  'WHATSAPP_ACCESS_TOKEN',
  'WHATSAPP_PHONE_NUMBER_ID',
  'WHATSAPP_API_VERSION',
  'WHATSAPP_TEMPLATE_NAME',
  'WHATSAPP_TEMPLATE_LANGUAGE',
] as const;

const payload = {
  inquiryType: 'property' as const,
  name: 'Amina Example',
  phone: '+351 912 345 678',
  email: 'amina@example.com',
  subject: 'Viewing request',
  message: 'I would like to arrange a viewing.',
  propertyTitle: 'Lisbon Apartment',
  propertyReference: 'CA-1042',
  submittedAt: new Date('2026-12-30T06:48:24.000Z'),
};

async function withEnvironment(
  values: Record<string, string | undefined>,
  action: () => Promise<void>,
): Promise<void> {
  const keys = Object.keys(values);
  const original = new Map(keys.map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    await action();
  } finally {
    for (const key of keys) {
      const value = original.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('inquiry notification includes visitor details, inquiry type, property, and submission date', () => {
  const text = buildInquiryNotificationText(payload);

  assert.match(text, /Inquiry type: property/);
  assert.match(text, /Name: Amina Example/);
  assert.match(text, /Phone: \+351 912 345 678/);
  assert.match(text, /Email: amina@example\.com/);
  assert.match(text, /Subject: Viewing request/);
  assert.match(text, /Message: I would like to arrange a viewing\./);
  assert.match(text, /Property: Lisbon Apartment/);
  assert.match(text, /Property reference: CA-1042/);
  assert.match(text, /Submission date \(UTC\): 2026-12-30T06:48:24\.000Z/);
});

test('advisor inquiries identify the advisor in the notification', () => {
  const text = buildInquiryNotificationText({
    ...payload,
    inquiryType: 'agent',
    advisorName: 'Lina Sousa',
  });

  assert.match(text, /Advisor: Lina Sousa/);
});

test('WhatsApp fallback is a prefilled message to the business number', () => {
  const fallback = new URL(buildWhatsAppFallbackUrl(payload));

  assert.equal(fallback.origin + fallback.pathname, 'https://wa.me/351920609986');
  assert.match(fallback.searchParams.get('text') || '', /Inquiry type: property/);
  assert.match(fallback.searchParams.get('text') || '', /Property reference: CA-1042/);
});

test('missing notification providers are reported without claiming delivery', async () => {
  await withEnvironment(
    {
      SMTP_HOST: undefined,
      SMTP_USER: undefined,
      SMTP_PASS: undefined,
      ...Object.fromEntries(whatsappKeys.map((key) => [key, undefined])),
    },
    async () => {
      const result = await notifyBusinessOfInquiry(payload);
      assert.equal(result.emailSent, false);
      assert.equal(result.whatsappStatus, 'not_configured');
      assert.ok(result.whatsappFallbackUrl);
    },
  );
});

test('email success remains successful when automatic WhatsApp is not configured', async () => {
  await withEnvironment(
    Object.fromEntries(whatsappKeys.map((key) => [key, undefined])),
    async () => {
      const deliveredTo: string[] = [];
      const result = await notifyBusinessOfInquiry(payload, async ({ to }) => {
        deliveredTo.push(to);
        return { sent: true };
      });

      assert.equal(result.emailSent, true);
      assert.equal(result.whatsappStatus, 'not_configured');
      assert.ok(result.whatsappFallbackUrl);
      assert.deepEqual(deliveredTo, ['chaudharyazharlda@gmail.com']);
    },
  );
});

test('WhatsApp delivery is attempted even when email delivery fails', async () => {
  const originalFetch = globalThis.fetch;
  let requestBody = '';
  globalThis.fetch = async (_input, init) => {
    requestBody = String(init?.body || '');
    return new Response(null, { status: 200 });
  };

  await withEnvironment(
    {
      WHATSAPP_ACCESS_TOKEN: 'test-token',
      WHATSAPP_PHONE_NUMBER_ID: 'test-phone-id',
      WHATSAPP_API_VERSION: 'v23.0',
      WHATSAPP_TEMPLATE_NAME: 'inquiry_notification',
      WHATSAPP_TEMPLATE_LANGUAGE: 'en',
    },
    async () => {
      try {
        const result = await notifyBusinessOfInquiry(payload, async () => ({
          sent: false,
          reason: 'SMTP unavailable',
        }));

        assert.equal(result.emailSent, false);
        assert.equal(result.whatsappStatus, 'accepted');
        assert.equal(result.whatsappFallbackUrl, null);
        assert.match(requestBody, /Lisbon Apartment/);
        assert.match(requestBody, /Viewing request/);
      } finally {
        globalThis.fetch = originalFetch;
      }
    },
  );
});

test('failed automatic WhatsApp delivery returns a manual fallback without suppressing email', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(null, { status: 503 });
  const originalConsoleError = console.error;
  console.error = () => undefined;

  await withEnvironment(
    {
      WHATSAPP_ACCESS_TOKEN: 'test-token',
      WHATSAPP_PHONE_NUMBER_ID: 'test-phone-id',
      WHATSAPP_API_VERSION: 'v23.0',
      WHATSAPP_TEMPLATE_NAME: 'inquiry_notification',
      WHATSAPP_TEMPLATE_LANGUAGE: 'en',
    },
    async () => {
      try {
        const result = await notifyBusinessOfInquiry(payload, async () => ({ sent: true }));

        assert.equal(result.emailSent, true);
        assert.equal(result.whatsappStatus, 'failed');
        assert.ok(result.whatsappFallbackUrl);
      } finally {
        globalThis.fetch = originalFetch;
        console.error = originalConsoleError;
      }
    },
  );
});
