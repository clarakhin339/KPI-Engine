import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { KeyRoundIcon, RefreshCwIcon, ShieldCheckIcon, SmartphoneIcon, UserIcon } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { Panel } from '../components/common/Panel';
import { StatusPill } from '../components/common/StatusPill';
import { Button } from '../components/ui/Button';
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '../components/ui/Dialog';
import { Input } from '../components/ui/Input';
import { useApp } from '../lib/store';
import { formatDateTime } from '../lib/utils';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function secretFor(seed: string) {
  let out = '';
  for (let i = 0; i < 16; i++) {
    let h = 0;
    const key = `${seed}:${i}`;
    for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 997;
    out += BASE32[h % BASE32.length];
  }
  return out.match(/.{1,4}/g)?.join(' ') ?? out;
}

function genRecoveryCodes() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: 8 }, () => {
    let code = '';
    for (let i = 0; i < 9; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
      if (i === 3) code += '-';
    }
    return code;
  });
}

function MockQr({ secret }: {secret: string;}) {
  const size = 21;
  const finderOn = (r: number, c: number) =>
  r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
  const cells: boolean[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (r < 7 && c < 7) cells.push(finderOn(r, c));else
      if (r < 7 && c >= size - 7) cells.push(finderOn(r, c - (size - 7)));else
      if (r >= size - 7 && c < 7) cells.push(finderOn(r - (size - 7), c));else
      {
        let h = 0;
        const key = `${secret}:${r * size + c}`;
        for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 997;
        cells.push(h % 3 !== 0);
      }
    }
  }
  return (
    <div
      className="w-36 shrink-0 rounded border border-line bg-white p-2"
      style={{ display: 'grid', gridTemplateColumns: `repeat(${size}, 1fr)` }}>
      
      {cells.map((on, i) => <span key={i} className={`aspect-square ${on ? 'bg-black' : 'bg-white'}`} />)}
    </div>);

}

type WizardStep = 'scan' | 'confirm' | 'codes';

export function ProfilePage() {
  const {
    me,
    teamById,
    positionById,
    rankById,
    updateMyProfile,
    setTwoFactor,
    updateRecoveryCodes,
    logAction,
    pushToast
  } = useApp();

  const [firstName, setFirstName] = useState(me.firstName);
  const [lastName, setLastName] = useState(me.lastName);
  const [email, setEmail] = useState(me.email);
  const [profileError, setProfileError] = useState('');

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwError, setPwError] = useState('');

  const [wizard, setWizard] = useState<WizardStep | null>(null);
  const [code, setCode] = useState('');
  const [wizardError, setWizardError] = useState('');
  const [pendingCodes, setPendingCodes] = useState<string[]>([]);
  const [codesOpen, setCodesOpen] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);

  useEffect(() => {
    setFirstName(me.firstName);
    setLastName(me.lastName);
    setEmail(me.email);
    setProfileError('');
    setPw({ current: '', next: '', confirm: '' });
    setPwError('');
    setWizard(null);
    setCode('');
    setWizardError('');
    setCodesOpen(false);
    setDisableOpen(false);
  }, [me.id]);

  const twoFactor = me.twoFactor;
  const secret = twoFactor?.secret ?? secretFor(me.id);

  const saveProfile = (e: FormEvent) => {
    e.preventDefault();
    const failure = updateMyProfile({ firstName, lastName, email });
    if (failure) return setProfileError(failure);
    setProfileError('');
    pushToast({ title: 'Profile updated', tone: 'success' });
  };

  const savePassword = (e: FormEvent) => {
    e.preventDefault();
    if (!pw.current) return setPwError('Enter your current password.');
    if (pw.next.length < 8) return setPwError('New password must be at least 8 characters.');
    if (pw.next !== pw.confirm) return setPwError('New passwords do not match.');
    setPwError('');
    setPw({ current: '', next: '', confirm: '' });
    logAction('Changed own password', 'Profile', `${me.firstName} ${me.lastName}`, 'warning');
    pushToast({ title: 'Password changed', tone: 'success' });
  };

  const confirmCode = () => {
    if (code.replace(/\D/g, '').length !== 6) {
      setWizardError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setWizardError('');
    setPendingCodes(genRecoveryCodes());
    setWizard('codes');
  };

  const finishSetup = () => {
    setTwoFactor(true, pendingCodes, secret);
    setWizard(null);
    setCode('');
    pushToast({ title: 'Two-factor authentication enabled', tone: 'success' });
  };

  return (
    <>
      <PageHeader
        breadcrumb={['Account', 'My profile']}
        title="My profile"
        description="Your personal information and account security. Organisation details are managed by HR." />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Personal information" description="Name and sign-in email. Organisation details come from HR records.">
          <div className="mb-4 grid grid-cols-2 gap-3 rounded border border-line bg-panel2 p-3 sm:grid-cols-4">
            <div><p className="mono-label">Code</p><p className="mt-1 font-mono text-sm text-fg">{me.employeeCode}</p></div>
            <div><p className="mono-label">Department</p><p className="mt-1 text-sm text-fg">{teamById(me.teamId)?.name ?? '—'}</p></div>
            <div><p className="mono-label">Position</p><p className="mt-1 text-sm text-fg">{positionById(me.positionId)?.title ?? '—'}</p></div>
            <div><p className="mono-label">Rank</p><p className="mt-1 text-sm text-fg">{rankById(me.rankId)?.name ?? '—'}</p></div>
          </div>
          <form onSubmit={saveProfile} noValidate>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="First name"
                value={firstName}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setFirstName(e.target.value)} />
              
              <Input
                label="Last name"
                value={lastName}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setLastName(e.target.value)} />
              
            </div>
            <div className="mt-3">
              <Input
                label="Email"
                type="email"
                value={email}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
                helperText="This is your sign-in email." />
              
            </div>
            {profileError && <p className="mt-3 text-sm text-danger">{profileError}</p>}
            <div className="mt-4 flex justify-end">
              <Button type="submit" leftIcon={<UserIcon size={14} />}>Save changes</Button>
            </div>
          </form>
        </Panel>

        <Panel title="Password" description="Change your sign-in password (demo — not verified).">
          <form onSubmit={savePassword} noValidate>
            <Input
              label="Current password"
              type="password"
              value={pw.current}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setPw({ ...pw, current: e.target.value })}
              autoComplete="current-password" />
            
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="New password"
                type="password"
                value={pw.next}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setPw({ ...pw, next: e.target.value })}
                autoComplete="new-password" />
              
              <Input
                label="Confirm new password"
                type="password"
                value={pw.confirm}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setPw({ ...pw, confirm: e.target.value })}
                autoComplete="new-password" />
              
            </div>
            {pwError && <p className="mt-3 text-sm text-danger">{pwError}</p>}
            <div className="mt-4 flex justify-end">
              <Button type="submit" variant="secondary" leftIcon={<KeyRoundIcon size={14} />}>Change password</Button>
            </div>
          </form>
        </Panel>
      </div>

      <Panel
        title="Two-factor authentication"
        description="Require a 6-digit code from an authenticator app at sign-in."
        className="mt-4"
        actions={
        twoFactor?.enabled ?
        <StatusPill status="Enabled" tone="positive" /> :
        <StatusPill status="Not enabled" tone="neutral" />
        }>
        
        {twoFactor?.enabled ?
        <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded border border-line bg-surface2">
                <SmartphoneIcon size={16} className="text-fgmuted" />
              </span>
              <div>
                <p className="text-sm font-medium text-fg">Authenticator app</p>
                <p className="font-mono text-2xs text-fgsubtle">
                  Enabled {twoFactor.enabledAt ? formatDateTime(twoFactor.enabledAt) : '—'}
                </p>
              </div>
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              <Button size="small" variant="secondary" onClick={() => setCodesOpen(true)}>
                Recovery codes
              </Button>
              <Button
              size="small"
              variant="tertiary"
              onClick={() => setDisableOpen(true)}>
                Disable
              </Button>
            </div>
          </div> :

        <div className="flex flex-wrap items-center gap-4">
            <p className="max-w-xl text-sm text-fgmuted">
              Add an extra layer of security. After enabling, sign-in requires a rotating
              6-digit code in addition to your password.
            </p>
            <Button
            className="ml-auto"
            leftIcon={<ShieldCheckIcon size={14} />}
            onClick={() => {
              setCode('');
              setWizardError('');
              setWizard('scan');
            }}>
              Set up two-factor authentication
            </Button>
          </div>
        }
      </Panel>

      <Dialog isOpen={wizard === 'scan'} onClose={() => setWizard(null)} size="md">
        <DialogHeader>
          <h2 className="text-base font-semibold text-fg">Set up two-factor · Step 1 of 3</h2>
          <p className="text-xs text-fgmuted">Scan with your authenticator app, or enter the key manually.</p>
        </DialogHeader>
        <DialogContent className="max-h-[70vh] overflow-y-auto">
          <div className="flex items-start gap-4">
            <MockQr secret={secret} />
            <div className="min-w-0">
              <p className="mono-label">Manual entry key</p>
              <p className="mt-1 break-all font-mono text-sm text-fg">{secret}</p>
              <p className="mt-2 text-xs text-fgmuted">
                Works with Google Authenticator, Microsoft Authenticator, 1Password and similar apps.
              </p>
            </div>
          </div>
        </DialogContent>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setWizard(null)}>Cancel</Button>
          <Button onClick={() => setWizard('confirm')}>Next</Button>
        </DialogFooter>
      </Dialog>

      <Dialog isOpen={wizard === 'confirm'} onClose={() => setWizard(null)} size="md">
        <DialogHeader>
          <h2 className="text-base font-semibold text-fg">Set up two-factor · Step 2 of 3</h2>
          <p className="text-xs text-fgmuted">Enter the 6-digit code shown in your app to confirm pairing.</p>
        </DialogHeader>
        <DialogContent className="max-h-[70vh] overflow-y-auto">
          <Input
            label="Authentication code"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setCode(e.target.value)}
            placeholder="000000"
            error={wizardError || undefined}
            helperText="Codes rotate every 30 seconds. Any 6 digits work in this demo." />
          
        </DialogContent>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setWizard('scan')}>Back</Button>
          <Button onClick={confirmCode}>Verify</Button>
        </DialogFooter>
      </Dialog>

      <Dialog isOpen={wizard === 'codes'} onClose={() => setWizard(null)} size="md">
        <DialogHeader>
          <h2 className="text-base font-semibold text-fg">Set up two-factor · Step 3 of 3</h2>
          <p className="text-xs text-fgmuted">
            Save these recovery codes somewhere safe. Each works once if you lose your device.
          </p>
        </DialogHeader>
        <DialogContent className="max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-1.5">
            {pendingCodes.map((recoveryCode) =>
          <code key={recoveryCode} className="rounded border border-line bg-surface2 px-2 py-1.5 text-center font-mono text-xs text-fg">
                {recoveryCode}
              </code>
          )}
          </div>
        </DialogContent>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setWizard(null)}>Cancel</Button>
          <Button leftIcon={<ShieldCheckIcon size={14} />} onClick={finishSetup}>I've saved them — enable</Button>
        </DialogFooter>
      </Dialog>

      <Dialog isOpen={codesOpen} onClose={() => setCodesOpen(false)} size="md">
        <DialogHeader>
          <h2 className="text-base font-semibold text-fg">Recovery codes</h2>
          <p className="text-xs text-fgmuted">Each code can be used once in place of an authenticator code.</p>
        </DialogHeader>
        <DialogContent className="max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-1.5">
            {(twoFactor?.recoveryCodes ?? []).map((recoveryCode) =>
          <code key={recoveryCode} className="rounded border border-line bg-surface2 px-2 py-1.5 text-center font-mono text-xs text-fg">
                {recoveryCode}
              </code>
          )}
            {!twoFactor?.recoveryCodes?.length &&
          <p className="col-span-2 text-sm text-fgmuted">No recovery codes stored.</p>
          }
          </div>
        </DialogContent>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setCodesOpen(false)}>Close</Button>
          <Button
            variant="secondary"
            leftIcon={<RefreshCwIcon size={14} />}
            onClick={() => {
              const codes = genRecoveryCodes();
              updateRecoveryCodes(codes);
              pushToast({ title: 'New recovery codes generated', description: 'Previous codes no longer work.', tone: 'success' });
            }}>
            Regenerate
          </Button>
        </DialogFooter>
      </Dialog>

      <Dialog isOpen={disableOpen} onClose={() => setDisableOpen(false)} size="sm">
        <DialogHeader>
          <h2 className="text-base font-semibold text-fg">Disable two-factor?</h2>
        </DialogHeader>
        <DialogContent>
          <p className="text-sm text-fgmuted">
            Sign-in will only need your password. Recovery codes are discarded. This change is audited.
          </p>
        </DialogContent>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setDisableOpen(false)}>Cancel</Button>
          <Button
            variant="destructive"
            onClick={() => {
              setTwoFactor(false);
              setDisableOpen(false);
              pushToast({ title: 'Two-factor authentication disabled', tone: 'success' });
            }}>
            Disable
          </Button>
        </DialogFooter>
      </Dialog>
    </>);

}
