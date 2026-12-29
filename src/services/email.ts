import nodemailer from 'nodemailer';

export interface OutboundEmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendEmailNotification(payload: OutboundEmailPayload): Promise<{
  sent: boolean;
  reason?: string;
}> {
  const host = process.env['SMTP_HOST'];
  const user = process.env['SMTP_USER'];
  const pass = process.env['SMTP_PASS'];
  const port = Number(process.env['SMTP_PORT'] || 587);
  const secure = process.env['SMTP_SECURE'] === 'true';
  const from = process.env['SMTP_FROM'] || process.env['SMTP_USER'] || '';

  if (!host || !user || !pass) {
    return { sent: false, reason: 'SMTP credentials not configured' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
    });
    return { sent: true };
  } catch (error) {
    console.error('SMTP notification send failed:', error);
    return { sent: false, reason: 'Email transport error' };
  }
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env['CLOUDINARY_CLOUD_NAME'] &&
      process.env['CLOUDINARY_API_KEY'] &&
      process.env['CLOUDINARY_API_SECRET'],
  );
}
