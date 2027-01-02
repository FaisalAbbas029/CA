export const BUSINESS_EMAIL = 'chaudharyazharlda@gmail.com';
export const BUSINESS_WHATSAPP_PHONE = '+351 920 609 986';
export const BUSINESS_WHATSAPP_URL = `https://wa.me/${BUSINESS_WHATSAPP_PHONE.replace(/\D/g, '')}`;
export const KAINAT_WHATSAPP_PHONE = '+351 920 521 314';
export const KAINAT_WHATSAPP_URL = `https://wa.me/${KAINAT_WHATSAPP_PHONE.replace(/\D/g, '')}`;

export interface InquiryMessageDetails {
  inquiryType: 'property' | 'contact' | 'agent';
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  advisorName?: string | null;
  propertyTitle?: string | null;
  propertyReference?: string | null;
  submittedAt: Date;
}

export function buildInquiryMessageText(payload: InquiryMessageDetails): string {
  const details = [
    'New website inquiry',
    `Inquiry type: ${payload.inquiryType}`,
    `Name: ${payload.name}`,
    `Phone: ${payload.phone || 'Not provided'}`,
    `Email: ${payload.email}`,
    `Subject: ${payload.subject || 'General inquiry'}`,
    `Message: ${payload.message}`,
    `Property: ${payload.propertyTitle || 'Not applicable'}`,
    `Property reference: ${payload.propertyReference || 'Not applicable'}`,
  ];
  if (payload.advisorName) details.push(`Advisor: ${payload.advisorName}`);
  details.push(`Submission date (UTC): ${payload.submittedAt.toISOString()}`);
  return details.join('\n');
}
