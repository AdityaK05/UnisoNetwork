import type { EmailPayload, EmailProvider } from '../types';

export class ResendProvider implements EmailProvider {
  constructor(private readonly apiKey: string, private readonly fromEmail: string) {}

  async send(payload: EmailPayload): Promise<void> {
    if (!this.apiKey?.trim()) throw new Error('RESEND_API_KEY is required for Resend');
    if (!this.fromEmail?.trim()) throw new Error('FROM_EMAIL is required for Resend');

    let response: Response;
    try {
      response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.apiKey.trim()}`,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          from: this.fromEmail.trim(),
          to: [payload.to],
          subject: payload.subject,
          text: payload.text || '',
          html: payload.html,
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new Error('Resend email submission failed');
    }

    if (response.status >= 200 && response.status < 300) return;
    throw new Error('Resend did not accept the email');
  }
}
