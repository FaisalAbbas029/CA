import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  Download,
  KeyRound,
  Loader2,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { LocalizedContent, useTranslation } from '../../context/LocaleContext';
import { authFetch } from '../../lib/firebase';

type GateMode = 'setup' | 'verify';
type GateStage = 'start-setup' | 'setup' | 'verify' | 'recovery-codes';

interface AdminMfaGateProps {
  email: string;
  mode: GateMode;
  onVerified: () => void;
  onSignOut: () => void;
}

async function responseError(response: Response, fallback: string): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
      return data.error;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function AdminMfaGate({ email, mode, onVerified, onSignOut }: AdminMfaGateProps) {
  const { t } = useTranslation();
  const [stage, setStage] = useState<GateStage>(mode === 'setup' ? 'start-setup' : 'verify');
  const [qrImageUrl, setQrImageUrl] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [code, setCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [downloaded, setDownloaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!qrImageUrl) return;
    return () => URL.revokeObjectURL(qrImageUrl);
  }, [qrImageUrl]);

  useEffect(() => {
    if (stage !== 'recovery-codes' || downloaded) return;
    const preventLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const protectedUrl = window.location.href;
    const historyMarker = { adminRecoveryGuard: true };
    const preventBackNavigation = (event: PopStateEvent) => {
      event.stopImmediatePropagation();
      window.history.pushState(historyMarker, '', protectedUrl);
      setError('Download and store the recovery codes before leaving this screen.');
    };
    window.history.pushState(historyMarker, '', protectedUrl);
    window.addEventListener('beforeunload', preventLeaving);
    window.addEventListener('popstate', preventBackNavigation, true);
    return () => {
      window.removeEventListener('beforeunload', preventLeaving);
      window.removeEventListener('popstate', preventBackNavigation, true);
    };
  }, [downloaded, stage]);

  const startEnrollment = async (endpoint: '/setup' | '/recovery/setup', body?: { code: string }) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setQrImageUrl(null);
    try {
      const setupResponse = await authFetch(`/api/admin/mfa${endpoint}`, {
        method: 'POST',
        body: body ? JSON.stringify(body) : JSON.stringify({}),
      });
      if (!setupResponse.ok) {
        setError(await responseError(setupResponse, 'Unable to start authenticator setup.'));
        return;
      }
      setStage('setup');

      const qrResponse = await authFetch('/api/admin/mfa/setup/qr');
      if (!qrResponse.ok) {
        setError(await responseError(qrResponse, 'Unable to load the one-time setup QR code.'));
        return;
      }
      const nextQrUrl = URL.createObjectURL(await qrResponse.blob());
      setQrImageUrl(nextQrUrl);
      setStage('setup');
      setCode('');
      setRecoveryCode('');
    } catch {
      setError('A network error prevented secure authenticator setup.');
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const endpoint = stage === 'setup' ? 'setup/verify' : 'verify';
      const response = await authFetch(`/api/admin/mfa/${endpoint}`, {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      if (!response.ok) {
        setError(await responseError(response, 'Unable to verify your authenticator code.'));
        return;
      }

      if (stage === 'setup') {
        const result: unknown = await response.json();
        if (
          !result ||
          typeof result !== 'object' ||
          !('recoveryCodes' in result) ||
          !Array.isArray(result.recoveryCodes) ||
          result.recoveryCodes.some((value) => typeof value !== 'string')
        ) {
          setError('Enrollment succeeded, but recovery codes were not returned. Contact support before leaving.');
          return;
        }
        setRecoveryCodes(result.recoveryCodes);
        setQrImageUrl(null);
        setStage('recovery-codes');
      } else {
        onVerified();
      }
    } catch {
      setError('A network error prevented authenticator verification.');
    } finally {
      setBusy(false);
    }
  };

  const downloadRecoveryCodes = () => {
    const contents = [
      t('CHAUDHARY AZHAR UNIPESSOAL LDA — Administrator recovery codes'),
      `${t('Account')}: ${email}`,
      t('Each code can be used once to replace a lost authenticator.'),
      t('Store this file securely. These codes will not be shown again.'),
      '',
      ...recoveryCodes,
      '',
    ].join('\n');
    const fileUrl = URL.createObjectURL(new Blob([contents], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = 'admin-recovery-codes.txt';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    setDownloaded(true);
  };

  const isSetup = stage === 'start-setup' || stage === 'setup';
  const title =
    stage === 'recovery-codes'
      ? 'Save your recovery codes'
      : isSetup
        ? 'Set up your authenticator'
        : 'Verify your identity';

  return (
    <LocalizedContent>
    <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#111111] px-4 py-8 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(201,162,39,0.18),transparent_48%)]"
      />
      <section className="relative z-10 w-full max-w-4xl overflow-hidden rounded-2xl border border-[#C9A227]/25 bg-[#FFFFFF] shadow-2xl">
        <div className="grid min-h-[560px] grid-cols-1 lg:grid-cols-[0.8fr_1.2fr]">
          <aside className="flex flex-col justify-between bg-[#111111] p-6 text-white sm:p-8">
            <div>
              <BrandLogo tone="dark" size="md" showWordmark={false} />
              <p className="mt-7 inline-flex items-center gap-2 rounded-full border border-[#C9A227]/30 bg-[#C9A227]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#E4C76B]">
                <ShieldCheck className="h-3.5 w-3.5" /> Administrator security
              </p>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Protect your management console.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/65">
                Confirm access with a time-based code from Google Authenticator or a compatible app.
                Verification is enforced by the server for every administrator action.
              </p>
            </div>
            <div className="mt-8 border-t border-white/10 pt-4 text-xs text-white/55">
              <p className="truncate font-semibold text-white/80">{email}</p>
              <button
                type="button"
                onClick={onSignOut}
                disabled={stage === 'recovery-codes' && !downloaded}
                className="mt-3 font-semibold text-[#E4C76B] hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
              >
                Sign out
              </button>
            </div>
          </aside>

          <div className="flex flex-col p-5 sm:p-8 lg:p-10">
            <div className="mb-6 flex items-center gap-3 border-b border-[#EAEAEA] pb-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C9A227]/12 text-[#8C6D11]">
                {stage === 'recovery-codes' ? (
                  <KeyRound className="h-5 w-5" />
                ) : isSetup ? (
                  <QrCode className="h-5 w-5" />
                ) : (
                  <ShieldCheck className="h-5 w-5" />
                )}
              </span>
              <div>
                <h2 className="text-lg font-extrabold text-[#111111]">{title}</h2>
                <p className="mt-0.5 text-xs text-[#777777]">
                  {stage === 'recovery-codes'
                    ? 'Generated once for this account'
                    : isSetup
                      ? 'One-time enrollment · expires in 10 minutes'
                      : 'Admin access requires a valid current code'}
                </p>
              </div>
            </div>

            {error && (
              <div role="alert" className="mb-5 rounded-lg border border-[#DC3545]/30 bg-[#DC3545]/5 px-4 py-3 text-sm text-[#B42332]">
                {error}
              </div>
            )}

            {stage === 'start-setup' && (
              <div className="flex flex-1 flex-col justify-center">
                <p className="text-sm leading-relaxed text-[#555555]">
                  Scan a one-time QR code with Google Authenticator. Then enter the six-digit code
                  from the app to activate two-factor authentication.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void startEnrollment('/setup')}
                  className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#111111] px-5 py-3 text-sm font-bold text-[#E4C76B] hover:bg-[#252525] disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
                  Begin secure setup
                </button>
              </div>
            )}

            {stage === 'setup' && (
              <div className="grid flex-1 grid-cols-1 gap-6 md:grid-cols-[minmax(180px,0.8fr)_1.2fr]">
                <div className="flex flex-col items-center justify-center rounded-xl border border-[#EAEAEA] bg-[#F8F8F6] p-4">
                  {qrImageUrl ? (
                    <img
                      src={qrImageUrl}
                      alt="One-time Google Authenticator setup QR code"
                      className="aspect-square w-full max-w-[240px] rounded bg-white p-2"
                    />
                  ) : (
                    <Loader2 className="h-6 w-6 animate-spin text-[#8C6D11]" />
                  )}
                  <p className="mt-3 text-center text-[11px] leading-relaxed text-[#777777]">
                    This QR code is shown once and expires in 10 minutes.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void startEnrollment('/setup')}
                    className="mt-3 text-xs font-bold text-[#8C6D11] underline underline-offset-2 disabled:opacity-50"
                  >
                    Issue a new setup QR
                  </button>
                </div>
                <div className="flex flex-col justify-center">
                  <ol className="space-y-2 text-xs leading-relaxed text-[#555555]">
                    <li><strong className="text-[#111111]">1.</strong> Open Google Authenticator and add an account.</li>
                    <li><strong className="text-[#111111]">2.</strong> Scan the QR code once.</li>
                    <li><strong className="text-[#111111]">3.</strong> Enter the current six-digit code below.</li>
                  </ol>
                  <form onSubmit={(event) => void submitCode(event)} className="mt-5">
                    <label htmlFor="admin-totp-code" className="mb-1.5 block text-xs font-bold text-[#111111]">
                      Six-digit verification code
                    </label>
                    <input
                      id="admin-totp-code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="w-full rounded-lg border border-[#D9D9D5] bg-white px-3 py-3 text-center text-lg font-bold tracking-[0.35em] text-[#111111] outline-none focus:border-[#C9A227] focus:ring-2 focus:ring-[#C9A227]/15"
                      aria-describedby="admin-totp-help"
                    />
                    <p id="admin-totp-help" className="mt-1.5 text-[11px] text-[#777777]">
                      Codes refresh every 30 seconds. Setup expires after 10 minutes.
                    </p>
                    <button
                      type="submit"
                      disabled={busy || code.length !== 6 || !qrImageUrl}
                      className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-bold text-[#E4C76B] hover:bg-[#252525] disabled:opacity-55"
                    >
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                      Activate two-factor authentication
                    </button>
                  </form>
                </div>
              </div>
            )}

            {stage === 'verify' && (
              <div className="flex flex-1 flex-col justify-center">
                <p className="text-sm leading-relaxed text-[#555555]">
                  Enter the current code from your authenticator app. Each code can be used only once.
                </p>
                <form onSubmit={(event) => void submitCode(event)} className="mt-6">
                  <label htmlFor="admin-login-totp-code" className="mb-1.5 block text-xs font-bold text-[#111111]">
                    Authenticator code
                  </label>
                  <input
                    id="admin-login-totp-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full rounded-lg border border-[#D9D9D5] bg-white px-3 py-3 text-center text-lg font-bold tracking-[0.35em] text-[#111111] outline-none focus:border-[#C9A227] focus:ring-2 focus:ring-[#C9A227]/15"
                  />
                  <button
                    type="submit"
                    disabled={busy || code.length !== 6}
                    className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-bold text-[#E4C76B] hover:bg-[#252525] disabled:opacity-55"
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                    Verify and continue
                    {!busy && <ArrowRight className="h-4 w-4" />}
                  </button>
                </form>
                <div className="mt-6 border-t border-[#EAEAEA] pt-5">
                  <p className="text-xs font-bold text-[#111111]">Lost access to your authenticator?</p>
                  <label htmlFor="admin-recovery-code" className="mb-1.5 mt-3 block text-xs text-[#555555]">
                    Use a one-time recovery code to replace it
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="admin-recovery-code"
                      autoComplete="off"
                      value={recoveryCode}
                      onChange={(event) => setRecoveryCode(event.target.value)}
                      className="min-w-0 flex-1 rounded-lg border border-[#D9D9D5] bg-white px-3 py-2.5 font-mono text-sm uppercase tracking-wider outline-none focus:border-[#C9A227] focus:ring-2 focus:ring-[#C9A227]/15"
                    />
                    <button
                      type="button"
                      disabled={busy || recoveryCode.trim().length < 12}
                      onClick={() => void startEnrollment('/recovery/setup', { code: recoveryCode })}
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#C9A227]/50 px-4 py-2 text-xs font-bold text-[#725A13] hover:bg-[#C9A227]/8 disabled:opacity-50"
                    >
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                      Replace authenticator
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#777777]">
                    The recovery code is consumed immediately. Existing admin sessions are revoked
                    and you must enroll a new authenticator to regain access.
                  </p>
                </div>
              </div>
            )}

            {stage === 'recovery-codes' && (
              <div className="flex flex-1 flex-col">
                <div className="rounded-lg border border-[#C9A227]/35 bg-[#C9A227]/8 p-3 text-xs leading-relaxed text-[#6E5714]">
                  Save these codes now. They are shown only once, stored as hashes, and each code
                  can replace a lost authenticator one time.
                </div>
                <ul
                  aria-label="One-time administrator recovery codes"
                  className="mt-4 grid grid-cols-1 gap-2 rounded-xl border border-[#EAEAEA] bg-[#F8F8F6] p-4 font-mono text-sm font-bold tracking-wider text-[#111111] sm:grid-cols-2"
                >
                  {recoveryCodes.map((recovery) => <li key={recovery}>{recovery}</li>)}
                </ul>
                <div className="mt-auto flex flex-col gap-3 pt-6 sm:flex-row">
                  <button
                    type="button"
                    onClick={downloadRecoveryCodes}
                    className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-bold ${
                      downloaded
                        ? 'border-[#219653]/30 bg-[#219653]/8 text-[#1b7a44]'
                        : 'border-[#111111] bg-white text-[#111111] hover:bg-[#F8F8F6]'
                    }`}
                  >
                    {downloaded ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
                    {downloaded ? 'Downloaded' : 'Download recovery codes'}
                  </button>
                  <button
                    type="button"
                    disabled={!downloaded}
                    onClick={() => {
                      setRecoveryCodes([]);
                      onVerified();
                    }}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-bold text-[#E4C76B] hover:bg-[#252525] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Continue to admin console <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
                {!downloaded && (
                  <p className="mt-2 text-center text-[11px] text-[#777777]">
                    Download and safely store your codes before continuing.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
    </LocalizedContent>
  );
}
