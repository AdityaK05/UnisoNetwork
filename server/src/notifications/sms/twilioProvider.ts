import twilio from 'twilio';
import type { SmsProvider, SmsPayload } from '../types';

export class TwilioProvider implements SmsProvider {
  private client: twilio.Twilio | null = null;
  constructor(
    private readonly accountSid: string,
    private readonly authToken: string,
    private readonly fromNumber: string,
  ) {}

  async send(payload: SmsPayload): Promise<void> {
    if (!this.accountSid?.trim()) throw new Error('TWILIO_ACCOUNT_SID is required for Twilio');
    if (!this.authToken?.trim()) throw new Error('TWILIO_AUTH_TOKEN is required for Twilio');
    if (!this.fromNumber?.trim()) throw new Error('TWILIO_FROM_NUMBER is required for Twilio');

    try {
      this.client ??= twilio(this.accountSid, this.authToken, { logLevel: 'error' });
      const message = await this.client.messages.create({
        body: payload.body,
        from: this.fromNumber,
        to: payload.to
      });
      if (message.sid && !message.errorCode &&
          ['accepted', 'scheduled', 'queued', 'sending', 'sent', 'delivered', 'read'].includes(message.status)) {
        return;
      }
    } catch {
      throw new Error('Twilio SMS submission failed');
    }
    throw new Error('Twilio did not accept the SMS');
  }

  // Utility method to validate phone number format
  static isValidPhoneNumber(phone: string): boolean {
    // Basic E.164 format validation (starts with + followed by digits)
    const e164Regex = /^\+[1-9]\d{1,14}$/;
    return e164Regex.test(phone);
  }

  // Utility method to format phone number to E.164
  static formatToE164(phone: string, defaultCountryCode: string = '+1'): string {
    // Remove all non-digit characters
    const digits = phone.replace(/\D/g, '');
    
    // If already starts with country code, add +
    if (digits.length > 10) {
      return '+' + digits;
    }
    
    // If 10 digits, assume US number
    if (digits.length === 10) {
      return defaultCountryCode + digits;
    }
    
    // Return as-is if can't determine format
    return phone;
  }
}
