import test from 'node:test';
import assert from 'node:assert/strict';
import { getTextDirection, resolveInitialLocale, translateText } from './LocaleContext';

test('English is the default locale while saved language preferences are preserved', () => {
  assert.equal(resolveInitialLocale(null), 'en');
  assert.equal(resolveInitialLocale('invalid'), 'en');
  assert.equal(resolveInitialLocale('pt'), 'pt');
});

test('locale dictionaries provide translated interface labels for all supported locales', () => {
  assert.equal(translateText('pt', 'Contact Us'), 'Contacte-nos');
  assert.equal(translateText('en', 'Contact Us'), 'Contact Us');
  assert.equal(translateText('nl', 'Contact Us'), 'Contact');
  assert.equal(translateText('ar', 'Contact Us'), 'اتصل بنا');
});

test('Arabic is right-to-left and other supported locales remain left-to-right', () => {
  assert.equal(getTextDirection('ar'), 'rtl');
  assert.equal(getTextDirection('pt'), 'ltr');
  assert.equal(getTextDirection('en'), 'ltr');
  assert.equal(getTextDirection('nl'), 'ltr');
});

test('property discovery and service labels are translated for Portuguese, Dutch, and Arabic', () => {
  const labels = [
    'Properties for Sale',
    'Listing Type',
    'No matching properties found',
    'Real Estate Services',
    'My Profile',
    'Agent & Owner Portal',
    'Security & Password',
    'Change Password',
    'Send these details via WhatsApp',
    'Google sign-in is blocked for this domain. Add this site in Firebase Authentication > Settings > Authorized domains.',
    'Your browser blocked the Google sign-in popup. Continuing in this tab.',
    'Sign in to Admin Console',
    'Admin Sign-In Required',
    'Verifying Session',
    'Sign in with an authorized Google administrator account to access inventory controls, analytics, user roles, and company settings for',
    'Change Administrator Password',
    'Restored Príncipe Real Townhouse',
    'River outlook',
    'Coming Soon',
    'Company License Number',
    'Pending client information',
    'Business Hours',
    'Saturday',
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Closed',
    'Monday - Friday, 9 AM - 6 PM; weekends: Closed',
    'Apartment',
    'Commercial Property',
    'Chaudhary Azhar Real Estate was officially registered in 2023 and is committed to providing professional real estate services with a customer-focused approach.',
    'Your message has been sent to our team.',
    'Unable to deliver your inquiry email. Please use WhatsApp to contact our team.',
    'Transparency notice: Demonstration property listings and testimonials are fictional and do not represent verified company inventory. Team profiles use client-provided information.',
    'A thoughtfully restored townhouse with bright reception rooms, refined period details and a private terrace. This fictional showcase home illustrates a central Lisbon residence with generous entertaining space.',
  ];

  for (const locale of ['pt', 'nl', 'ar'] as const) {
    for (const label of labels) {
      assert.notEqual(translateText(locale, label), label, `${locale} is missing: ${label}`);
    }
  }
  assert.equal(translateText('pt', 'Villa'), 'Moradia');
  assert.equal(translateText('pt', 'GESTORA DE OPERAÇÕES'), 'GESTORA DE OPERAÇÕES');
  assert.notEqual(translateText('nl', 'GESTORA DE OPERAÇÕES'), 'GESTORA DE OPERAÇÕES');
  assert.notEqual(translateText('ar', 'ASSISTENTE ADMINISTRATIVA'), 'ASSISTENTE ADMINISTRATIVA');
});
