import { sendEmailNotification } from './email.ts';
import {
  BUSINESS_EMAIL,
  BUSINESS_WHATSAPP_PHONE,
  buildInquiryMessageText,
  type InquiryMessageDetails,
} from '../utils/inquiryMessage.ts';

export interface InquiryNotificationPayload extends InquiryMessageDetails {
  additionalRecipient?: string | null;
}

export interface InquiryNotificationResult {
  emailSent: boolean;
  emailFailureReason?: string;
  additionalEmailSent: boolean | null;
  whatsappStatus: 'accepted' | 'not_configured' | 'failed';
  whatsappFallbackUrl: string | null;
}

const BUSINESS_WHATSAPP = BUSINESS_WHATSAPP_PHONE.replace(/\D/g, '');

export function buildInquiryNotificationText(payload: InquiryNotificationPayload): string {
  return buildInquiryMessageText(payload);
}

export function buildWhatsAppFallbackUrl(payload: InquiryNotificationPayload): string {
  const text = buildInquiryNotificationText(payload);
  return `https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(text)}`;
}

async function sendWhatsAppNotification(
  payload: InquiryNotificationPayload,
): Promise<InquiryNotificationResult['whatsappStatus']> {
  const token = process.env['WHATSAPP_ACCESS_TOKEN'];
  const phoneNumberId = process.env['WHATSAPP_PHONE_NUMBER_ID'];
  const apiVersion = process.env['WHATSAPP_API_VERSION'];
  const templateName = process.env['WHATSAPP_TEMPLATE_NAME'];
  const templateLanguage = process.env['WHATSAPP_TEMPLATE_LANGUAGE'];
  if (!token && !phoneNumberId && !apiVersion && !templateName && !templateLanguage) {
    return 'not_configured';
  }
  if (!token || !phoneNumberId || !apiVersion || !templateName || !templateLanguage) {
    console.error('WhatsApp Cloud API configuration is incomplete.');
    return 'failed';
  }
  const targetDetails = payload.advisorName
    ? `Advisor: ${payload.advisorName}`
    : [payload.propertyTitle, payload.propertyReference].filter(Boolean).join(' — ') ||
      'Not applicable';

  try {
    const response = await fetch(
      `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: BUSINESS_WHATSAPP,
          type: 'template',
          template: {
            name: templateName,
            language: { code: templateLanguage },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: payload.name },
                  { type: 'text', text: payload.phone || 'Not provided' },
                  { type: 'text', text: payload.email },
                  {
                    type: 'text',
                    text: `${payload.inquiryType}: ${payload.subject || 'General inquiry'}\n${payload.message}`,
                  },
                  { type: 'text', text: targetDetails },
                  { type: 'text', text: payload.submittedAt.toISOString() },
                ],
              },
            ],
          },
        }),
      },
    );
    if (!response.ok) {
      console.error(`WhatsApp Cloud API rejected an inquiry notification (HTTP ${response.status}).`);
      return 'failed';
    }
    return 'accepted';
  } catch (error) {
    console.error('WhatsApp Cloud API request failed:', error);
    return 'failed';
  }
}

export async function notifyBusinessOfInquiry(
  payload: InquiryNotificationPayload,
  sendEmail = sendEmailNotification,
): Promise<InquiryNotificationResult> {
  const text = buildInquiryNotificationText(payload);
  const safeSubject = (payload.subject || 'New Inquiry').replace(/[\r\n]+/g, ' ');
  const subject = `[CHAUDHAR AZHAR UNIPESSOAL LDA] ${safeSubject}`;
  const businessEmailTask = sendEmail({ to: BUSINESS_EMAIL, subject, text });
  const additionalEmailTask =
    payload.additionalRecipient &&
    payload.additionalRecipient.toLowerCase() !== BUSINESS_EMAIL
      ? sendEmail({ to: payload.additionalRecipient, subject, text })
      : Promise.resolve(null);
  const [businessEmail, additionalEmail, whatsappStatus] = await Promise.all([
    businessEmailTask,
    additionalEmailTask,
    sendWhatsAppNotification(payload),
  ]);

  return {
    emailSent: businessEmail.sent,
    emailFailureReason: businessEmail.sent ? undefined : businessEmail.reason || 'Email transport failed.',
    additionalEmailSent: additionalEmail?.sent ?? null,
    whatsappStatus,
    whatsappFallbackUrl:
      whatsappStatus === 'accepted' ? null : buildWhatsAppFallbackUrl(payload),
  };
}
