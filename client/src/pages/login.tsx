import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, Redirect, useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';
import { AuthForm, FormError, useSubmission } from '@/components/auth/AuthForm';
import OtpVerification from '@/components/auth/OtpVerification';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/AuthContext';
import authService, { type Challenge } from '@/services/auth';

export default function Login() {
    const { login, loading, isAuthenticated } = useAuth();
    const [path] = useLocation();
    const historyState = useHistoryState();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [challenge, setChallenge] = useState<Challenge | null>(null);
    const [sent, setSent] = useState(false);
    const submission = useSubmission();
    const { run, pending, error } = submission;

    if (isAuthenticated) return /^\/login\/?$/i.test(path) ? <Redirect to="/groups" replace /> : null;

    async function sendCode(step: Challenge) {
        await authService.requestLoginCode(step);
        setSent(true);
    }

    async function signIn() {
        const result = await authService.login({ email: email.trim(), password });
        if ('user' in result) {
            login(result.user);
            return;
        }
        try {
            await sendCode(result);
        } finally {
            setChallenge(result);
        }
    }

    if (challenge) {
        return (
            <OtpVerification submission={submission} sent={sent}
                destination={challenge.two_factor_channel === 'email' ? email.trim() : 'your registered mobile number'}
                onSend={() => sendCode(challenge)}
                onVerify={async (code, trust) => login((await authService.verifyLoginCode(challenge.user_id, code, trust)).user)}
                onBackup={async (code) => login((await authService.verifyBackupCode(challenge.user_id, code)).user)}
                onBack={() => { setChallenge(null); setSent(false); }} />
        );
    }

    return (
        <AuthForm title="Sign in">
            {historyState?.passwordReset === true && (
                <p role="status" className="text-sm">Your password has been reset. Sign in with your new password.</p>
            )}
            <form aria-busy={!!pending || loading} aria-describedby={error ? 'form-error' : undefined} onSubmit={(event) => {
                event.preventDefault();
                if (!loading) void run('login', signIn);
            }}>
                <fieldset disabled={!!pending || loading} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="email">Email address</Label>
                        <Input id="email" name="email" type="email" autoComplete="username" required
                            value={email} onChange={(event) => setEmail(event.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Label htmlFor="password">Password</Label>
                            <Link href="/forgot-password" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Forgot password?</Link>
                        </div>
                        <Input id="password" name="password" type="password" autoComplete="current-password" required
                            value={password} onChange={(event) => setPassword(event.target.value)} />
                    </div>
                    <FormError error={error} />
                    <Button type="submit" disabled={!!pending || loading} className="w-full">
                        {loading ? 'Checking session...' : pending ? 'Signing in...' : 'Sign in'}<ArrowRight aria-hidden="true" />
                    </Button>
                </fieldset>
            </form>
            <p className="text-center text-sm text-muted-foreground">
                New to UNiSO? <Link href="/signup" className="font-medium text-primary underline-offset-4 hover:underline">Create an account</Link>
            </p>
        </AuthForm>
    );
}
