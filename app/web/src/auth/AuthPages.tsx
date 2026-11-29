import { useMutation, useQuery } from '@tanstack/react-query';
import { CalendarCheck, FileText, Fingerprint, KeyRound, Lock, Mail, MessageSquare, ShieldCheck, Smartphone, Stethoscope, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { get, post } from '../api';
import { loginWithPasskey, passkeysSupported, registerPasskey, securityKeySecondFactor } from '../lib/passkeys';
import { errorCode, errorMessage } from '../errors';
import { useI18n } from '../i18n';
import { useSession } from '../session';
import type { Me } from '../types';
import { BrandMark, Button, Checkbox, DemoBanner, FullText, Notice, Segmented, TextField } from '../ui';
import { TextSizeButton } from '../shared/AccountCards';
import { APP_META, explicitStaffApp, useStaffApp } from '../lib/appMode';
import { InstallBanner } from '../entry/EntryPages';
import { ApiError } from '../api';

export function landingFor(me: Me | undefined): string {
  if (!me?.authenticated) return '/logowanie';
  const staff = me.user?.staff;
  if (me.mfa?.required || me.mfa?.enrollRequired) return staff ? '/panel/mfa' : '/mfa';
  if (staff && me.user?.mustChangePassword) return '/panel/zmiana-hasla';
  // aplikacja Eternal Lekarz otwiera panel w widoku lekarza
  return staff ? (explicitStaffApp() === 'lekarz' ? '/panel?app=lekarz' : '/panel') : '/';
}

function AuthLayout({ children, staff }: { children: ReactNode; staff?: boolean }) {
  const { t, locale, setLocale } = useI18n();
  const { config } = useSession();
  return (
    <>
      {config?.demoMode && <DemoBanner />}
      <div className="auth-wrap">
        <aside className={`auth-aside ${staff ? 'staff' : ''}`} aria-hidden="true">
          <div className="brand">
            <BrandMark size={36} />
            <span className="brand-name" style={{ color: '#fff' }}>
              eternal <em style={{ color: 'rgba(255,255,255,.7)' }}>{staff ? (explicitStaffApp() === 'lekarz' ? t('Lekarz') : t('Placówka')) : t('Pacjent')}</em>
            </span>
          </div>
          <div>
            <h2>{staff ? t('Panel placówki na wspólnych danych z aplikacją pacjenta.') : t('Twoje wizyty, wyniki i kontakt z placówką w jednym miejscu.')}</h2>
            <ul>
              {(staff
                ? [
                    [Users, t('Kalendarz, grafik i kartoteka pacjentów — zmiany widoczne u pacjenta natychmiast.')],
                    [FileText, t('Wyniki i dokumenty udostępniane jednym kliknięciem, z potwierdzeniem odczytu.')],
                    [ShieldCheck, t('Logowanie dwuskładnikowe i pełny dziennik dostępu do danych.')],
                  ]
                : [
                    [CalendarCheck, t('Rezerwacja, odwołanie i zmiana terminu bez dzwonienia.')],
                    [FileText, t('Wyniki badań i zalecenia, gdy tylko lekarz je udostępni.')],
                    [MessageSquare, t('Bezpieczne wiadomości z rejestracją i lekarzem.')],
                  ]
              ).map(([Icon, text], i) => {
                const I = Icon as typeof Users;
                return (
                  <li key={i}>
                    <I size={22} />
                    <span>{text as string}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="small">{t('Dane przechowywane w standardzie HL7 FHIR R4. Aplikacja nie ocenia wyników i nie zastępuje porady lekarza.')}</p>
        </aside>
        <main className="auth-panel" id="main">
          <div className="row-between" style={{ marginBottom: 28 }}>
            <Link to={staff ? '/panel/logowanie' : '/logowanie'} className="brand">
              <BrandMark />
              <span className="brand-name">
                eternal <em>{staff ? (explicitStaffApp() === 'lekarz' ? t('Lekarz') : t('Placówka')) : t('Pacjent')}</em>
              </span>
            </Link>
            <div className="btn-row" style={{ flexWrap: 'nowrap' }}>
              <TextSizeButton />
              <Segmented
                label={t('Język')}
                value={locale}
                onChange={setLocale}
                options={[
                  { value: 'pl', label: 'PL' },
                  { value: 'en', label: 'EN' },
                ]}
              />
            </div>
          </div>
          {children}
          {config?.clinic.emergencyInfo && <p className="small muted" style={{ marginTop: 28 }}>{t(config.clinic.emergencyInfo)}</p>}
        </main>
      </div>
    </>
  );
}

export function LoginPage({ staff }: { staff?: boolean }) {
  const { t } = useI18n();
  const { me, setMe, config } = useSession();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // trzy osobne aplikacje: z wejścia placówki/lekarza serwer sprawdza, czy konto pasuje do aplikacji
  const staffApp = useStaffApp();
  const explicit = staff ? explicitStaffApp() : undefined;
  const appParam = explicit ? (explicit === 'lekarz' ? 'doctor' : 'clinic') : undefined;
  const login = useMutation({
    mutationFn: (cred?: { email: string; password: string }) => post<Me>('/api/auth/login', { ...(cred ?? { email, password }), ...(appParam ? { app: appParam } : {}) }),
    onSuccess: (m) => {
      setMe(m);
      nav(landingFor(m), { replace: true });
    },
  });
  if (me?.authenticated && !login.isPending) return <Navigate to={landingFor(me)} replace />;
  // tryb demonstracyjny: wejście jednym kliknięciem na konta fikcyjne (pokaz dla klinik i inwestorów)
  // Eternal Lekarz przyjmuje tylko konta z rolą lekarza — rejestracja i administrator logują się w Eternal Placówka
  const doctorApp = explicit === 'lekarz';
  const demoAccounts = staff
    ? [
        { email: 'anna.nowicka@eternal.local', label: t('Lekarz (interna)'), doctor: true },
        { email: 'piotr.zielinski@eternal.local', label: t('Lekarz (kardiologia)'), doctor: true },
        { email: 'recepcja@eternal.local', label: t('Rejestracja'), doctor: false },
        { email: 'admin@eternal.local', label: t('Administrator'), doctor: false },
        { email: 'joanna.malinowska@eternal.local', label: t('Lekarka (klinika estetyczna)'), doctor: true },
      ].filter((a) => !doctorApp || a.doctor)
    : [
        { email: 'pacjent@eternal.local', label: t('Pacjentka Anna Kowalska') },
        { email: 'maria@eternal.local', label: t('Pacjentka Maria (tożsamość niepotwierdzona)') },
        { email: 'karolina@eternal.local', label: t('Pacjentka Karolina (klinika estetyczna)') },
      ];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate();
  };
  return (
    <AuthLayout staff={staff}>
      <h1>{staff ? (explicit ? t('{app} — logowanie', { app: APP_META[staffApp].name }) : t('Logowanie personelu')) : t('Zaloguj się')}</h1>
      <p className="muted">
        {staff ? (doctorApp ? t('Aplikacja dla lekarzy: własna kolejka pacjentów, wizyty i wiadomości.') : t('Dostęp dla lekarzy, rejestracji i administratorów placówki.')) : t('Zaloguj się, aby zarządzać wizytami i zobaczyć wyniki.')}
      </p>
      <form className="stack" onSubmit={submit} noValidate style={{ marginTop: 16 }}>
        {login.isError && <Notice kind="danger">{errorMessage(login.error, t)} <WrongAppLink error={login.error} /></Notice>}
        <TextField label={t('E-mail')} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <TextField label={t('Hasło')} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Button type="submit" block loading={login.isPending} icon={<Lock size={18} />}>
          {t('Zaloguj się')}
        </Button>
        {!staff && <AltLogin email={email} />}
        {staff && <OidcLogin />}
        <div className="row-between small">
          <Link to="/zapomniane-haslo">{t('Nie pamiętasz hasła?')}</Link>
          {!staff ? <Link to="/rejestracja">{t('Załóż konto')}</Link> : <Link to="/logowanie">{t('Jestem pacjentem')}</Link>}
        </div>
        {!staff && (
          <p className="small muted" style={{ marginTop: 8 }}>
            {t('Pracujesz w placówce?')} <Link to="/panel/logowanie">{t('Przejdź do panelu personelu')}</Link>
          </p>
        )}
        <InstallBanner app={staff ? staffApp : 'pacjent'} />
        <p className="small muted" style={{ margin: 0 }}>
          <Link to="/strona">{t('O Eternal: aplikacje, cennik, kontakt')}</Link>
        </p>
        {config?.demoMode && (
          <Notice kind="info" title={t('Konta demonstracyjne')}>
            <div className="btn-row" style={{ marginBottom: 8 }}>
              {demoAccounts.map((a) => (
                <Button key={a.email} type="button" size="sm" variant="secondary" loading={login.isPending && login.variables?.email === a.email} onClick={() => login.mutate({ email: a.email, password: 'Eternal-Demo-2026' })}>
                  {a.label}
                </Button>
              ))}
            </div>
            <p className="small" style={{ margin: 0 }}>
              {staff ? (doctorApp ? 'anna.nowicka@eternal.local · piotr.zielinski@eternal.local' : 'recepcja@eternal.local · anna.nowicka@eternal.local · admin@eternal.local') : 'pacjent@eternal.local · maria@eternal.local'}
              <br />
              {t('Hasło')}: <span className="mono">Eternal-Demo-2026</span>
              {staff && (
                <>
                  <br />
                  {t('Sekret TOTP (MFA)')}: <span className="mono">JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP</span>
                </>
              )}
            </p>
            <p className="small" style={{ margin: '8px 0 0' }}>
              <Link to="/moduly">{t('Moduły i funkcje: co działa w aplikacji, a co jest w planie')}</Link>
            </p>
          </Notice>
        )}
      </form>
    </AuthLayout>
  );
}

/** Konto pasuje do innej aplikacji (Pacjent / Placówka / Lekarz) — link do właściwej. */
function WrongAppLink({ error }: { error: unknown }) {
  const { t } = useI18n();
  if (!(error instanceof ApiError) || error.code !== 'wrong_app') return null;
  const use = (error.details as { use?: string } | undefined)?.use;
  return use === 'patient' ? <a href="/?app=pacjent">{t('Otwórz Eternal Pacjent')}</a> : <a href="/panel/logowanie?app=placowka">{t('Otwórz Eternal Placówka')}</a>;
}

function AltLogin({ email }: { email: string }) {
  const { t } = useI18n();
  const { setMe } = useSession();
  const nav = useNavigate();
  const [sent, setSent] = useState(false);
  const passkey = useMutation({
    mutationFn: loginWithPasskey,
    onSuccess: (m) => {
      setMe(m);
      nav(landingFor(m), { replace: true });
    },
  });
  const magic = useMutation({ mutationFn: () => post('/api/auth/magic-link', { email }), onSuccess: () => setSent(true) });
  return (
    <div className="stack" style={{ gap: 8 }}>
      {passkeysSupported() && (
        <Button variant="secondary" block icon={<Fingerprint size={18} />} loading={passkey.isPending} onClick={() => passkey.mutate()}>
          {t('Zaloguj się kluczem dostępu (odcisk palca, twarz)')}
        </Button>
      )}
      <Button variant="ghost" block icon={<Mail size={18} />} disabled={!email.includes('@')} loading={magic.isPending} onClick={() => magic.mutate()}>
        {t('Wyślij mi link do logowania e-mailem')}
      </Button>
      {sent && <Notice kind="ok">{t('Jeśli konto istnieje, wysłaliśmy link do logowania (ważny 15 minut).')}</Notice>}
      {passkey.isError && <Notice kind="danger">{errorMessage(passkey.error, t)}</Notice>}
    </div>
  );
}

function OidcLogin() {
  const { t } = useI18n();
  const q = useQuery({ queryKey: ['oidc'], queryFn: () => get<{ enabled: boolean; label: string }>('/api/auth/oidc') });
  if (!q.data?.enabled) return null;
  return (
    <a className="btn secondary block" href="/api/auth/oidc/start?returnTo=/panel">
      <KeyRound size={18} /> {q.data.label}
    </a>
  );
}

export function MfaPage({ staff }: { staff?: boolean }) {
  const { t } = useI18n();
  const { me, setMe, logout } = useSession();
  const nav = useNavigate();
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const enroll = !!me?.mfa?.enrollRequired || (staff && !me?.mfa?.enrolled);

  const startSetup = useMutation({
    mutationFn: () => post<{ secret: string; qrDataUrl: string }>('/api/auth/mfa/setup'),
    onSuccess: setSetup,
  });
  const verify = useMutation({
    mutationFn: () => post<Me>(enroll ? '/api/auth/mfa/enable' : '/api/auth/mfa/verify', { code }),
    onSuccess: (m) => {
      setMe(m);
      nav(landingFor(m), { replace: true });
    },
  });

  const { config } = useSession();
  const demoCode = useQuery({
    queryKey: ['mfa-demo-code'],
    queryFn: () => get<{ code: string | null }>('/api/auth/mfa/demo-code'),
    enabled: !!config?.demoMode && !!me?.authenticated && !enroll,
    retry: false,
    refetchInterval: 10_000,
  });

  useEffect(() => {
    if (enroll && !setup && !startSetup.isPending && me?.authenticated) startSetup.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enroll, me?.authenticated]);

  if (!me?.authenticated) return <Navigate to={staff ? '/panel/logowanie' : '/logowanie'} replace />;
  if (!me.mfa?.required && !me.mfa?.enrollRequired) return <Navigate to={landingFor(me)} replace />;

  return (
    <AuthLayout staff={staff}>
      <h1>{enroll ? t('Skonfiguruj logowanie dwuskładnikowe') : t('Potwierdź logowanie')}</h1>
      <p className="muted">
        {enroll
          ? t('Dla kont personelu drugi składnik jest obowiązkowy. Zeskanuj kod w aplikacji uwierzytelniającej (np. Google Authenticator, Microsoft Authenticator) i wpisz 6-cyfrowy kod.')
          : t('Wpisz 6-cyfrowy kod z aplikacji uwierzytelniającej.')}
      </p>
      <form
        className="stack"
        style={{ marginTop: 16 }}
        onSubmit={(e) => {
          e.preventDefault();
          verify.mutate();
        }}
      >
        {enroll && setup && (
          <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
            <img src={setup.qrDataUrl} alt={t('Kod QR do aplikacji uwierzytelniającej')} className="qr" />
            <div className="small">
              <p className="muted">{t('Nie możesz zeskanować? Wpisz klucz ręcznie:')}</p>
              <p className="mono" style={{ wordBreak: 'break-all' }}>{setup.secret}</p>
            </div>
          </div>
        )}
        {verify.isError && <Notice kind="danger">{errorMessage(verify.error, t)}</Notice>}
        <TextField
          label={t('Kod z aplikacji')}
          className="input input-otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          pattern="\d{6}"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          autoFocus
          required
        />
        {demoCode.data && (
          <Notice kind="info" title={t('Tryb demonstracyjny')}>
            {demoCode.data.code ? (
              <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
                <span>
                  {t('Bieżący kod konta demo:')} <strong className="mono">{demoCode.data.code}</strong>
                </span>
                <Button type="button" size="sm" variant="secondary" onClick={() => setCode(demoCode.data!.code!)}>
                  {t('Wpisz kod')}
                </Button>
              </div>
            ) : (
              t('Kod z tego okresu został już użyty — za chwilę pojawi się następny.')
            )}
          </Notice>
        )}
        <Button type="submit" block loading={verify.isPending} disabled={code.length !== 6} icon={<Smartphone size={18} />}>
          {enroll ? t('Włącz i kontynuuj') : t('Potwierdź')}
        </Button>
        <MfaAlternatives enroll={!!enroll} />
        <Button variant="ghost" onClick={() => void logout()}>
          {t('Wyloguj')}
        </Button>
      </form>
    </AuthLayout>
  );
}

function MfaAlternatives({ enroll }: { enroll: boolean }) {
  const { t } = useI18n();
  const { me, setMe } = useSession();
  const nav = useNavigate();
  const [recovery, setRecovery] = useState('');
  const [showRecovery, setShowRecovery] = useState(false);
  const done = (m: Me) => {
    setMe(m);
    nav(landingFor(m), { replace: true });
  };
  const key = useMutation({ mutationFn: securityKeySecondFactor, onSuccess: done });
  const enrollKey = useMutation({ mutationFn: () => registerPasskey(t('Klucz sprzętowy')), onSuccess: (r) => done(r.me) });
  const rec = useMutation({ mutationFn: () => post<Me>('/api/auth/mfa/recovery', { code: recovery }), onSuccess: done });
  const keys = me?.mfa?.methods?.keys ?? 0;
  return (
    <div className="stack" style={{ gap: 8 }}>
      {!enroll && keys > 0 && passkeysSupported() && (
        <Button variant="secondary" block icon={<KeyRound size={18} />} loading={key.isPending} onClick={() => key.mutate()}>
          {t('Użyj klucza sprzętowego')}
        </Button>
      )}
      {enroll && passkeysSupported() && (
        <Button variant="secondary" block icon={<KeyRound size={18} />} loading={enrollKey.isPending} onClick={() => enrollKey.mutate()}>
          {t('Zamiast aplikacji: zarejestruj klucz sprzętowy (YubiKey)')}
        </Button>
      )}
      {!enroll && (
        <Button variant="ghost" size="sm" onClick={() => setShowRecovery(!showRecovery)}>
          {t('Nie mam dostępu do aplikacji — użyj kodu odzyskiwania')}
        </Button>
      )}
      {showRecovery && (
        <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
          <TextField label={t('Kod odzyskiwania')} value={recovery} onChange={(e) => setRecovery(e.target.value.toUpperCase())} />
          <Button disabled={recovery.replace(/[^A-Z0-9]/g, '').length !== 8} loading={rec.isPending} onClick={() => rec.mutate()}>
            {t('Potwierdź')}
          </Button>
        </div>
      )}
      {(key.isError || enrollKey.isError || rec.isError) && <Notice kind="danger">{errorMessage(key.error ?? enrollKey.error ?? rec.error, t)}</Notice>}
    </div>
  );
}

export function RegisterPage() {
  const { t, locale } = useI18n();
  const { me, setMe, config } = useSession();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const prefill = params.get('kod') ?? '';
  const [mode, setMode] = useState<'new' | 'code'>(prefill ? 'code' : 'new');
  const [f, setF] = useState({ given: '', family: '', birthDate: '', pesel: '', phone: '', email: '', password: '', password2: '', activationCode: prefill });
  const [consents, setConsents] = useState<Record<string, boolean>>({});
  const [localError, setLocalError] = useState('');
  const reg = useMutation({
    mutationFn: () =>
      post<Me>('/api/auth/register', {
        ...f,
        activationCode: mode === 'code' ? f.activationCode : undefined,
        pesel: mode === 'new' ? f.pesel : undefined,
        locale,
        consents,
      }),
    onSuccess: (m) => {
      setMe(m);
      nav('/', { replace: true });
    },
  });
  if (me?.authenticated) return <Navigate to={landingFor(me)} replace />;
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const code = errorCode(reg.error);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (f.password !== f.password2) return setLocalError(t('Hasła nie są identyczne.'));
    const missing = config?.consents.filter((c) => c.required && !consents[c.type]);
    if (missing?.length) return setLocalError(t('Zaakceptuj wymagane zgody, aby założyć konto.'));
    reg.mutate();
  };

  return (
    <AuthLayout>
      <h1>{t('Załóż konto')}</h1>
      <p className="muted">{t('Konto pozwala rezerwować wizyty, odbierać wyniki i pisać do placówki.')}</p>
      <form className="stack-lg" onSubmit={submit} noValidate style={{ marginTop: 12 }}>
        <Segmented
          label={t('Sposób rejestracji')}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'new', label: t('Nowy pacjent') },
            { value: 'code', label: t('Mam kod z placówki') },
          ]}
        />
        {mode === 'code' && (
          <Notice kind="info"><FullText text="Kod aktywacyjny otrzymasz w rejestracji po okazaniu dokumentu tożsamości. Połączy konto z Twoją kartoteką i od razu da dostęp do wyników." /></Notice>
        )}
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="sr-only">{t('Dane osobowe')}</legend>
          {mode === 'code' && (
            <TextField label={t('Kod aktywacyjny')} value={f.activationCode} onChange={set('activationCode')} placeholder="ABCD-EFGH-JK" autoComplete="off" required />
          )}
          <div className="grid-2">
            <TextField label={t('Imię')} value={f.given} onChange={set('given')} autoComplete="given-name" required />
            <TextField label={t('Nazwisko')} value={f.family} onChange={set('family')} autoComplete="family-name" required />
          </div>
          <div className="grid-2">
            <TextField label={t('Data urodzenia')} type="date" value={f.birthDate} onChange={set('birthDate')} autoComplete="bday" required={mode === 'code'} />
            {mode === 'new' && (
              <TextField label={t('PESEL (opcjonalnie)')} inputMode="numeric" maxLength={11} value={f.pesel} onChange={set('pesel')} hint={t('Potrzebny do dokumentacji medycznej — możesz podać go w placówce.')} />
            )}
          </div>
          <div className="grid-2">
            <TextField label={t('E-mail')} type="email" value={f.email} onChange={set('email')} autoComplete="email" required />
            <TextField label={t('Telefon (opcjonalnie)')} type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" />
          </div>
          <div className="grid-2">
            <TextField
              label={t('Hasło')}
              type="password"
              value={f.password}
              onChange={set('password')}
              autoComplete="new-password"
              hint={t('Co najmniej {n} znaków. Sprawdzamy, czy hasło nie wyciekło (bez wysyłania hasła).', { n: config?.passwordMinLength ?? 10 })}
              required
            />
            <TextField label={t('Powtórz hasło')} type="password" value={f.password2} onChange={set('password2')} autoComplete="new-password" required />
          </div>
        </fieldset>
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: 650, marginBottom: 8 }}>{t('Zgody i oświadczenia')}</legend>
          {config?.consents.map((c) => (
            <Checkbox
              key={c.type}
              checked={!!consents[c.type]}
              onChange={(e) => setConsents({ ...consents, [c.type]: e.target.checked })}
              label={
                <>
                  {locale === 'en' ? c.label.en : c.label.pl}
                  {c.required ? <strong> *</strong> : <span className="muted"> ({t('dobrowolna, możesz zmienić później')})</span>}
                </>
              }
            />
          ))}
          <p className="small muted">{t('Administratorem danych jest placówka medyczna. Kontakt z inspektorem ochrony danych: {c}.', { c: config?.clinic.privacyContact || '—' })}</p>
          <p className="small">
            <a href="/strona/regulamin" target="_blank" rel="noopener">{t('Regulamin')}</a> · <a href="/strona/prywatnosc" target="_blank" rel="noopener">{t('Polityka prywatności')}</a> · <a href="/strona/zgody" target="_blank" rel="noopener">{t('Zgody')}</a>
          </p>
        </fieldset>
        {(localError || reg.isError) && (
          <Notice kind="danger">
            {localError || errorMessage(reg.error, t)}
            {code === 'pesel_registered_use_activation_code' && (
              <p style={{ marginTop: 6 }}>
                <Button size="sm" variant="secondary" onClick={() => setMode('code')}>
                  {t('Mam kod aktywacyjny')}
                </Button>
              </p>
            )}
          </Notice>
        )}
        <Button type="submit" block loading={reg.isPending} icon={<KeyRound size={18} />}>
          {t('Załóż konto')}
        </Button>
        <p className="small">
          {t('Masz już konto?')} <Link to="/logowanie">{t('Zaloguj się')}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const m = useMutation({ mutationFn: () => post('/api/auth/password/forgot', { email }) });
  return (
    <AuthLayout>
      <h1>{t('Reset hasła')}</h1>
      {m.isSuccess ? (
        <Notice kind="ok"><FullText text="Jeśli konto istnieje, wysłaliśmy na podany adres link do ustawienia nowego hasła. Link jest ważny 60 minut." /></Notice>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          <p className="muted">{t('Podaj adres e-mail konta — wyślemy link do ustawienia nowego hasła.')}</p>
          {m.isError && <Notice kind="danger">{errorMessage(m.error, t)}</Notice>}
          <TextField label={t('E-mail')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Button type="submit" loading={m.isPending}>
            {t('Wyślij link')}
          </Button>
        </form>
      )}
      <p className="small" style={{ marginTop: 16 }}>
        <Link to="/logowanie">{t('Wróć do logowania')}</Link>
      </p>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const [password, setPassword] = useState('');
  const m = useMutation({ mutationFn: () => post('/api/auth/password/reset', { token: params.get('token') ?? '', password }) });
  return (
    <AuthLayout>
      <h1>{t('Ustaw nowe hasło')}</h1>
      {m.isSuccess ? (
        <Notice kind="ok">
          {t('Hasło zostało zmienione. Wylogowaliśmy wszystkie sesje.')} <Link to="/logowanie">{t('Zaloguj się')}</Link>
        </Notice>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          {m.isError && <Notice kind="danger">{errorMessage(m.error, t)}</Notice>}
          <TextField label={t('Nowe hasło')} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <Button type="submit" loading={m.isPending}>
            {t('Zapisz hasło')}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

export function VerifyEmailPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const m = useMutation({ mutationFn: () => post('/api/auth/verify-email', { token: params.get('token') ?? '' }) });
  useEffect(() => {
    m.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <AuthLayout>
      <h1>{t('Potwierdzenie adresu e-mail')}</h1>
      {m.isPending && <p>{t('Sprawdzam link…')}</p>}
      {m.isSuccess && <Notice kind="ok">{t('Adres e-mail został potwierdzony.')}</Notice>}
      {m.isError && <Notice kind="danger">{errorMessage(m.error, t)}</Notice>}
      <p style={{ marginTop: 16 }}>
        <Link to="/">{t('Przejdź do aplikacji')}</Link>
      </p>
    </AuthLayout>
  );
}

export function ChangePasswordPage({ forced }: { forced?: boolean }) {
  const { t } = useI18n();
  const { setMe } = useSession();
  const nav = useNavigate();
  const [f, setF] = useState({ current: '', next: '', next2: '' });
  const [err, setErr] = useState('');
  const m = useMutation({
    mutationFn: () => post<Me>('/api/auth/password/change', { current: f.current, next: f.next }),
    onSuccess: (me) => {
      setMe(me);
      nav(landingFor(me), { replace: true });
    },
  });
  const content = (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        setErr('');
        if (f.next !== f.next2) return setErr(t('Hasła nie są identyczne.'));
        m.mutate();
      }}
    >
      {forced && <Notice kind="warn">{t('Konto zostało utworzone z hasłem tymczasowym. Ustaw własne hasło, aby kontynuować.')}</Notice>}
      {(err || m.isError) && <Notice kind="danger">{err || errorMessage(m.error, t)}</Notice>}
      <TextField label={t('Obecne hasło')} type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} required />
      <TextField label={t('Nowe hasło')} type="password" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} required />
      <TextField label={t('Powtórz nowe hasło')} type="password" autoComplete="new-password" value={f.next2} onChange={(e) => setF({ ...f, next2: e.target.value })} required />
      <Button type="submit" loading={m.isPending} icon={<Stethoscope size={18} />}>
        {t('Zmień hasło')}
      </Button>
    </form>
  );
  return forced ? (
    <AuthLayout staff>
      <h1>{t('Ustaw własne hasło')}</h1>
      {content}
    </AuthLayout>
  ) : (
    content
  );
}
