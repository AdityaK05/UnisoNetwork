import { z } from 'zod';
import { apiRequest } from '@/lib/queryClient';

const channel = z.enum(['email', 'sms']);
const user = z.object({
  id: z.union([z.number().int().positive(), z.string().min(1)]),
  name: z.string(),
  email: z.string(),
  avatar_url: z.string().nullish(),
  created_at: z.string().nullish(),
});
const session = z.object({ user });
const recoverySuccess = z.object({ success: z.literal(true) });
const challenge = z.object({
  require_otp: z.literal(true),
  user_id: z.number().int().positive(),
  two_factor_channel: channel,
});

export type User = z.infer<typeof user>;
export type Challenge = z.infer<typeof challenge>;
export type Channel = z.infer<typeof channel>;

export interface LoginData {
  email: string;
  password: string;
}

export interface SignupData extends LoginData {
  name: string;
  phone: string;
  channel: Channel;
}

async function request<Schema extends z.ZodTypeAny>(
  method: 'GET' | 'POST', path: string, schema: Schema, data?: unknown,
): Promise<z.infer<Schema>> {
  const response = await apiRequest(method, path, data);
  const result = schema.safeParse(await response.json().catch(() => null));
  if (!result.success) throw new Error('Unexpected account response. Please try again.');
  return result.data;
}

function unauthenticated(error: unknown) {
  return error instanceof Error && 'status' in error && error.status === 401;
}

export const authService = {
  async getCurrentUser(): Promise<User | null> {
    const result = await request('GET', '/api/session', z.object({ user: user.nullable() }));
    return result.user;
  },

  async logout(): Promise<void> {
    try {
      await apiRequest('POST', '/api/users/logout');
    } catch (error) {
      if (!unauthenticated(error)) throw error;
    }
  },

  login(data: LoginData) {
    return request('POST', '/api/users/login', z.union([challenge, session]), data);
  },

  forgotPassword(email: string) {
    return request('POST', '/api/auth/forgot-password', recoverySuccess, { email });
  },

  resetPassword(token: string, password: string, confirmPassword: string) {
    return request('POST', `/api/auth/reset-password/${encodeURIComponent(token)}`, recoverySuccess, {
      password, confirmPassword,
    });
  },

  async requestLoginCode({ user_id, two_factor_channel }: Challenge) {
    await apiRequest('POST', '/api/auth/2fa/request', { userId: user_id, channel: two_factor_channel });
  },

  verifyLoginCode(userId: number, otp: string, trustDevice: boolean) {
    return request('POST', '/api/auth/2fa/verify', session, { userId, otp, trustDevice });
  },

  verifyBackupCode(userId: number, backupCode: string) {
    return request('POST', '/api/auth/2fa/backup-verify', session, { userId, backupCode });
  },

  async getChannelConfig(): Promise<{ email: boolean; sms: boolean; directSignup: boolean }> {
    const result = await request(
      'GET',
      '/api/config/channels',
      z.object({ email: z.boolean(), sms: z.boolean(), directSignup: z.boolean() }),
    );
    return result;
  },

  registerDirect(data: { name: string; email: string; password: string }) {
    return request('POST', '/api/auth/register', session, data);
  },

  async sendOtp({ channel, email, phone }: SignupData) {
    const contact = channel === 'email' ? { email } : { phone };
    await apiRequest('POST', '/api/auth/send-otp', { ...contact, channel, purpose: 'signup' });
  },

  verifyOtpAndRegister({ name, email, phone, password, channel }: SignupData, code: string) {
    return request('POST', '/api/auth/verify-otp-register', session, {
      name, email, phone: channel === 'sms' ? phone : undefined,
      password_hash: password, otp_code: code, otp_type: channel, purpose: 'signup',
    });
  },
};

export default authService;
