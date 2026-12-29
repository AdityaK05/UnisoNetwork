import type { EmailPayload, EmailProvider } from '../types';

export class BrevoProvider implements EmailProvider {
  constructor(private readonly apiKey: string, private readonly fromEmail: string) {}

  async send(payload: EmailPayload): Promise<void> {
    if (!this.apiKey?.trim()) throw new Error('BREVO_API_KEY is required for Brevo');
    if (!this.fromEmail?.trim()) throw new Error('FROM_EMAIL is required for Brevo');

    let response: Response;
    try {
      response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': this.apiKey.trim(),
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { email: this.fromEmail.trim(), name: 'UNiSO' },
          to: [{ email: payload.to }],
          subject: payload.subject,
          textContent: payload.text || '',
          htmlContent: payload.html,
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new Error('Brevo email submission failed');
    }

    if (response.status >= 200 && response.status < 300) return;
    throw new Error('Brevo did not accept the email');
  }
}
