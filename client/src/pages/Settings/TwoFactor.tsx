import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, EyeOff, KeyRound, Monitor, RefreshCw, Trash2 } from 'lucide-react';
import { ChannelFields, FormError, useSubmission } from '@/components/auth/AuthForm';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/hooks/AuthContext';
import { apiRequest } from '@/lib/queryClient';
import type { Channel } from '@/services/auth';

interface TwoFactorSettings {
  two_factor_enabled: boolean;
  two_factor_channel: Channel | null;
  last_2fa_at: string | null;
  phone: string | null;
}

interface TrustedDevice {
  deviceId: string;
  deviceName: string;
  ipAddress: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
}

const settingsPath = '/api/users/me/2fa';
const backupPath = `${settingsPath}/backup-codes`;
const devicesPath = '/api/users/me/trusted-devices';

function useAccountQuery<Data>(path: string, enabled = true) {
  const { user } = useAuth();
  const queryKey = [path, user?.id];
  const query = useQuery<Data>({
    queryKey,
    queryFn: async () => (await apiRequest('GET', path)).json(),
    enabled: !!user && enabled,
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  return { ...query, queryKey };
}

export default function TwoFactorPage({ embedded = false }: { embedded?: boolean }) {
  const cache = useQueryClient();
  const account = useAccountQuery<TwoFactorSettings>(settingsPath);
  const settings = account.data;
  const active = !!settings?.two_factor_enabled;
  const codes = useAccountQuery<{ unusedCount: number }>(backupPath, active);
  const devices = useAccountQuery<{ devices: TrustedDevice[] }>(devicesPath, active);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [success, setSuccess] = useState('');
  const [draftEnabled, setEnabled] = useState<boolean>();
  const [draftChannel, setChannel] = useState<Channel>();
  const [phone, setPhone] = useState('');
  const { pending, error, run } = useSubmission();
  const enabled = draftEnabled ?? active;
  const channel = draftChannel ?? settings?.two_factor_channel ?? 'email';
  const changed = enabled !== active || (enabled && (channel !== settings?.two_factor_channel || (channel === 'sms' && !!phone)));

  function submit(action: string, task: () => Promise<void>) {
    setSuccess('');
    void run(action, task);
  }

  function save() {
    submit('save', async () => {
      const sms = enabled && channel === 'sms';
      await apiRequest('POST', settingsPath, {
        enabled, channel: enabled ? channel : undefined, phone: sms ? phone : undefined,
      });
      cache.setQueryData(account.queryKey, {
        ...settings,
        two_factor_enabled: enabled,
        two_factor_channel: enabled ? channel : null,
        phone: sms ? `***-***-${phone.slice(-4)}` : null,
      });
      setPhone('');
      setEnabled(undefined);
      setChannel(undefined);
      if (!enabled) setBackupCodes([]);
      setSuccess('Two-factor settings saved.');
    });
  }

  function runGenerateBackupCodes() {
    setConfirmReplace(false);
    submit('generate', async () => {
      const response = await apiRequest('POST', backupPath);
      const { backupCodes: generated }: { backupCodes: string[] } = await response.json();
      setBackupCodes(generated);
      cache.setQueryData(codes.queryKey, { unusedCount: generated.length });
      setSuccess('New backup codes generated.');
    });
  }

  function generateBackupCodes() {
    if (codes.data?.unusedCount) {
      setConfirmReplace(true);
      return;
    }
    runGenerateBackupCodes();
  }

  function copyCodes() {
    submit('copy', async () => {
      try {
        await navigator.clipboard.writeText(backupCodes.join('\n'));
      } catch {
        throw new Error('Could not copy codes. Select and copy them manually.');
      }
      setSuccess('Backup codes copied.');
    });
  }

  function revokeTrustedDevice(deviceId: string) {
    submit('revoke', async () => {
      await apiRequest('DELETE', `${devicesPath}/${encodeURIComponent(deviceId)}`);
      cache.setQueryData(devices.queryKey, {
        devices: devices.data?.devices.filter((device) => device.deviceId !== deviceId),
      });
      setSuccess('Device removed.');
    });
  }

  if (!settings) {
    return (
      <div className="space-y-3 p-4 text-sm">
        {account.isError ? (
          <>
            <FormError error={account.error.message} />
            <Button size="sm" variant="outline" disabled={account.isFetching} onClick={() => account.refetch()}>
              <RefreshCw aria-hidden="true" />Retry
            </Button>
          </>
        ) : <p role="status">Loading settings...</p>}
      </div>
    );
  }

  return (
    <div className={embedded ? 'space-y-5 text-sm' : 'space-y-5 border-t border-border p-4 text-sm'}>
      <Dialog open={confirmReplace} onOpenChange={setConfirmReplace}>
        <DialogContent className="max-w-sm border-border bg-card text-foreground">
          <DialogHeader>
            <DialogTitle>Replace backup codes?</DialogTitle>
            <DialogDescription>
              All unused backup codes will stop working immediately once new codes are generated.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmReplace(false)}>Cancel</Button>
            <Button variant="destructive" size="sm" onClick={runGenerateBackupCodes}>Replace codes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <form aria-busy={pending === 'save'} onSubmit={(event) => {
        event.preventDefault();
        if (changed) save();
      }}>
        <fieldset disabled={!!pending} className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="require-code">Require a code at sign-in</Label>
            <Switch id="require-code" checked={enabled} onCheckedChange={setEnabled} disabled={!!pending} />
          </div>
          {active && settings.two_factor_channel === 'sms' && settings.phone && (
            <p className="text-muted-foreground">Current number: {settings.phone}</p>
          )}
          {enabled && <ChannelFields channel={channel} phone={phone} onChannel={setChannel} onPhone={setPhone} />}
          {settings.last_2fa_at && (
            <p className="text-muted-foreground">Last verified: {new Date(settings.last_2fa_at).toLocaleString()}</p>
          )}
          <Button type="submit" size="sm" disabled={!!pending || !changed || (enabled && channel === 'sms' && !phone)}>
            <Check aria-hidden="true" />{pending === 'save' ? 'Saving...' : 'Save changes'}
          </Button>
        </fieldset>
      </form>
      <FormError error={error} />
      {success && <p role="status" className="font-medium">{success}</p>}
      {active && (
        <>
          <section className="space-y-3 border-t border-border pt-4">
            <h3 className="flex items-center gap-2 font-semibold"><KeyRound aria-hidden="true" className="size-4" />Backup codes</h3>
            {codes.isError ? (
              <>
                <p role="alert" className="text-destructive">{codes.error.message}</p>
                <Button size="sm" variant="outline" disabled={codes.isFetching} onClick={() => codes.refetch()}>
                  <RefreshCw aria-hidden="true" />Retry backup codes
                </Button>
              </>
            ) : codes.data ? (
              <>
                <p className="text-muted-foreground">{codes.data.unusedCount} unused</p>
                <Button size="sm" variant="outline" onClick={generateBackupCodes} disabled={!!pending || codes.isFetching}>
                  <KeyRound aria-hidden="true" />{pending === 'generate' ? 'Generating...' : codes.data.unusedCount ? 'Replace codes' : 'Generate codes'}
                </Button>
              </>
            ) : <p role="status">Loading backup count...</p>}
            {backupCodes.length > 0 && (
              <>
                <p>Store these codes securely. You cannot view them again after closing this panel.</p>
                <ul className="grid grid-cols-2 gap-2 rounded-md bg-muted p-3 font-mono">
                  {backupCodes.map((code) => <li className="select-all" key={code}>{code}</li>)}
                </ul>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={copyCodes} disabled={!!pending}><Copy aria-hidden="true" />Copy all</Button>
                  <Button variant="ghost" size="sm" onClick={() => setBackupCodes([])} disabled={!!pending}><EyeOff aria-hidden="true" />Dismiss codes</Button>
                </div>
              </>
            )}
          </section>
          <section className="space-y-3 border-t border-border pt-4">
            <h3 className="flex items-center gap-2 font-semibold"><Monitor aria-hidden="true" className="size-4" />Trusted devices</h3>
            {devices.isError ? (
              <>
                <p role="alert" className="text-destructive">{devices.error.message}</p>
                <Button size="sm" variant="outline" disabled={devices.isFetching} onClick={() => devices.refetch()}>
                  <RefreshCw aria-hidden="true" />Retry devices
                </Button>
              </>
            ) : !devices.data ? <p role="status">Loading devices...</p> : devices.data.devices.length === 0 ? (
              <p className="text-muted-foreground">No trusted devices.</p>
            ) : (
              <ul className="divide-y divide-border">
                {devices.data.devices.map((device) => (
                  <li key={device.deviceId} className="flex flex-wrap items-center justify-between gap-3 py-2">
                    <div className="min-w-0 flex-1 basis-48 break-words">
                      <p className="font-medium">{device.deviceName}</p>
                      {device.lastUsedAt && <p className="text-muted-foreground">Last used: {new Date(device.lastUsedAt).toLocaleString()}</p>}
                      {device.expiresAt && <p className="text-muted-foreground">Expires: {new Date(device.expiresAt).toLocaleDateString()}</p>}
                    </div>
                    <Button variant="outline" size="sm" disabled={!!pending || devices.isFetching}
                      aria-label={`Revoke trust for ${device.deviceName}`} onClick={() => revokeTrustedDevice(device.deviceId)}>
                      <Trash2 aria-hidden="true" />Revoke
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
