import sgMail from '@sendgrid/mail';
import type { EmailProvider, EmailPayload } from '../types';

export class SendGridProvider implements EmailProvider {
  constructor(private readonly apiKey: string, private readonly fromEmail: string) {}

  async send(payload: EmailPayload): Promise<void> {
    if (!this.apiKey?.trim()) throw new Error('SENDGRID_API_KEY is required for SendGrid');
    if (!this.fromEmail?.trim()) throw new Error('FROM_EMAIL is required for SendGrid');

    try {
      sgMail.setApiKey(this.apiKey);
      const [response] = await sgMail.send({
        to: payload.to,
        from: this.fromEmail,
        subject: payload.subject,
        text: payload.text || '',
        html: payload.html,
      });
      if (response.statusCode === 202) return;
    } catch {
      throw new Error('SendGrid email submission failed');
    }
    throw new Error('SendGrid did not accept the email');
  }
}
