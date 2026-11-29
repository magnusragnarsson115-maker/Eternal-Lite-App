import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowRight, Calculator, CheckCircle2, Download, Mail, Printer, Send, Smartphone } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { get, post } from '../api';
import { errorMessage } from '../errors';
import { useI18n } from '../i18n';
import { APP_ICON } from '../lib/appIcons';
import { useInstall } from '../lib/install';
import { Badge, BrandMark, Button, Checkbox, Notice, QueryError, SelectField, Skeleton, TextArea, TextField } from '../ui';
import { FAQ, PLAN_MATRIX } from './marketing';
import './site.css';

/**
 * Strona projektu Eternal (/strona): aplikacje (Pacjent, Placówka, Lekarz), cennik (propozycja do walidacji),
 * ekonomia projektu z kalkulatorem, instrukcja, kontakt, newsletter z podwójnym potwierdzeniem, regulamin,
 * polityka prywatności, pliki cookie i zgody. Treści z serwera (server/content/website.ts), teksty interfejsu przez t().
 */

type Text = { pl: string; en: string };

interface Plan {
  id: string;
  name: string;
  forWhom: Text;
  priceFrom: number;
  priceTo: number;
  features: Text[];
  highlight?: boolean;
}

interface Stage {
  id: string;
  name: string;
  clinics: number;
  activeUsers: number;
  costs: { key: string; label: Text; value: number }[];
  total: number;
  perUser: number;
  revenueAtAvg: number;
}

interface Consent {
  id: string;
  version: string;
  title: Text;
  text: Text;
}

export interface SiteData {
  version: string;
  demoMode: boolean;
  company: { name: string; address: string; nip: string; krs?: string; email: string; phone?: string; dpoEmail: string; draft: boolean };
  pricing: { plans: Plan[]; note: Text; extras: { name: Text; value: Text }[] };
  economics: null | {
    stages: Stage[];
    unitCosts: { llmPerQuery: number; sttPerMinute: number; ocrPerPage: number; sms: number; email: number };
    competitors: { name: string; price: Text }[];
    notes: Text[];
    avgSubscription: number;
  };
  legal: { id: string; version: string; effective: string; title: Text }[];
  legalDraftNote: Text;
  consents: { newsletter: Consent; contact: Consent };
  topics: { id: string; label: Text }[];
  guide: { id: string; title: Text; steps: { title: Text; text: Text; code?: string }[] }[];
  newsletterEnabled: boolean;
}

export function useSite() {
  return useQuery({ queryKey: ['public-site'], queryFn: () => get<SiteData>('/api/public/site'), staleTime: 300_000 });
}

function useTx() {
  const { locale } = useI18n();
  return (x: Text) => (locale === 'en' ? x.en : x.pl);
}

function useMoney() {
  const { locale } = useI18n();
  const f = useMemo(() => new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'pl-PL', { maximumFractionDigits: 0 }), [locale]);
  return (n: number) => f.format(Math.round(n));
}

const APPS = [
  { id: 'pacjent', name: 'Eternal Pacjent', href: '/?app=pacjent' },
  { id: 'placowka', name: 'Eternal Placówka', href: '/panel/?app=placowka' },
  { id: 'lekarz', name: 'Eternal Lekarz', href: '/panel/?app=lekarz' },
] as const;

// --- układ ---------------------------------------------------------------------------------------------------------

export function SiteLayout() {
  const { t, locale, setLocale } = useI18n();
  const site = useSite();
  const tx = useTx();
  const { pathname } = useLocation();
  // strona startowa i strona newslettera mają własny formularz — w stopce wtedy tylko link
  const ownNewsletter = pathname.replace(/\/$/, '') === '/strona' || pathname.startsWith('/strona/newsletter');
  const title = t('Eternal — aplikacje dla pacjenta, placówki i lekarza');
  useEffect(() => {
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);
  const nav = [
    { to: '/strona', label: t('Start'), end: true },
    { to: '/strona/funkcje', label: t('Funkcje') },
    { to: '/strona/aplikacje', label: t('Aplikacje') },
    { to: '/strona/cennik', label: t('Cennik') },
    ...(site.data?.economics ? [{ to: '/strona/ekonomia', label: t('Ekonomia projektu') }] : []),
    { to: '/strona/instrukcja', label: t('Instrukcja') },
    { to: '/strona/kontakt', label: t('Kontakt') },
  ];
  return (
    <div className="site">
      <a className="skip-link" href="#site-main">
        {t('Przejdź do treści')}
      </a>
      {site.data?.demoMode && <div className="site-banner">{t('Wersja pokazowa — dane fikcyjne.')}</div>}
      {site.data?.company.draft && !site.data.demoMode && <div className="site-banner warn">{t('Wersja robocza strony: uzupełnij dane firmy (SITE_* w .env) i zweryfikuj dokumenty z prawnikiem przed publikacją.')}</div>}
      <header className="site-head">
        <Link to="/strona" className="site-brand">
          <BrandMark size={32} />
          <span>Eternal</span>
        </Link>
        <nav className="site-nav" aria-label={t('Menu strony')}>
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="site-actions">
          <button type="button" className="btn ghost sm" onClick={() => setLocale(locale === 'en' ? 'pl' : 'en')} aria-label={t('Zmień język')}>
            {locale === 'en' ? 'PL' : 'EN'}
          </button>
          <a className="btn sm" href="/strona/aplikacje#zaloguj">
            {t('Zaloguj się')}
          </a>
        </div>
      </header>
      <main id="site-main" className="site-main">
        <Outlet />
      </main>
      <footer className="site-foot">
        <div className="site-foot-grid">
          <div>
            <strong>{site.data?.company.name ?? 'Eternal'}</strong>
            <p className="small">{site.data?.company.address}</p>
            {site.data?.company.nip && site.data.company.nip !== '—' && <p className="small">NIP {site.data.company.nip}</p>}
            <p className="small">
              <a href={`mailto:${site.data?.company.email ?? ''}`}>{site.data?.company.email}</a>
              {site.data?.company.phone ? ` · ${site.data.company.phone}` : ''}
            </p>
          </div>
          <div>
            <strong>{t('Dokumenty')}</strong>
            <ul className="site-links">
              <li>
                <Link to="/strona/regulamin">{t('Regulamin')}</Link>
              </li>
              <li>
                <Link to="/strona/prywatnosc">{t('Polityka prywatności')}</Link>
              </li>
              <li>
                <Link to="/strona/cookies">{t('Pliki cookie')}</Link>
              </li>
              <li>
                <Link to="/strona/zgody">{t('Zgody')}</Link>
              </li>
            </ul>
          </div>
          {site.data?.newsletterEnabled && (
            <div>
              <strong>{t('Newsletter')}</strong>
              {ownNewsletter ? (
                <p className="small">
                  <Link to="/strona/newsletter">{t('Zapisz się na newsletter')}</Link>
                </p>
              ) : (
                <NewsletterForm compact source="stopka" />
              )}
            </div>
          )}
        </div>
        <p className="small muted site-foot-note">
          {t('Eternal nie jest wyrobem medycznym: nie stawia rozpoznań i nie ocenia wyników. W nagłym zagrożeniu życia dzwoń pod 112.')}
          {site.data && ` · ${tx({ pl: 'wersja treści', en: 'content version' })} ${site.data.version}`}
        </p>
      </footer>
    </div>
  );
}

function SiteSkeleton({ q }: { q: ReturnType<typeof useSite> }): ReactNode {
  if (q.isLoading) return <Skeleton />;
  if (q.error) return <QueryError error={q.error} retry={() => q.refetch()} />;
  return null;
}

// strona główna i „Funkcje”: SiteMarketing.tsx

function AppCards() {
  const { t } = useI18n();
  const desc: Record<string, string> = {
    pacjent: t('Wyniki, wizyty, programy badań i wiadomości z placówki.'),
    placowka: t('Rejestracja, kalendarz, materiały od pacjentów i administracja placówki.'),
    lekarz: t('Kolejka pacjentów, wizyty, raport faktów, Scribe i wiadomości.'),
  };
  return (
    <section className="site-grid-3" aria-label={t('Aplikacje')}>
      {APPS.map((a) => (
        <div key={a.id} className={`site-card site-app ${a.id}`}>
          <img src={APP_ICON[a.id as keyof typeof APP_ICON]} alt="" width={64} height={64} />
          <h3>{a.name}</h3>
          <p>{desc[a.id]}</p>
          <a className="btn sm" href={a.href}>
            {t('Otwórz')}
          </a>
        </div>
      ))}
    </section>
  );
}

// --- aplikacje ----------------------------------------------------------------------------------------------------

export function SiteAppsPage() {
  const { t } = useI18n();
  const inst = useInstall();
  const store = useQuery({ queryKey: ['app-version'], queryFn: () => get<{ stores: Record<'patient' | 'clinic' | 'doctor', { ios?: string; android?: string }> }>('/api/public/app-version'), staleTime: 300_000 });
  const rows = [
    { id: 'pacjent', variant: 'patient' as const, name: 'Eternal Pacjent', who: t('Pacjenci i opiekunowie'), bundle: 'pl.eternal.app', entry: t('Link SMS od placówki albo konto własne') },
    { id: 'placowka', variant: 'clinic' as const, name: 'Eternal Placówka', who: t('Rejestracja, administratorzy, personel placówki'), bundle: 'pl.eternal.placowka', entry: t('Adres placówki: /placowka/<nazwa-placówki>') },
    { id: 'lekarz', variant: 'doctor' as const, name: 'Eternal Lekarz', who: t('Lekarze (także praktyka jednoosobowa)'), bundle: 'pl.eternal.lekarz', entry: t('Adres lekarza: /lekarz/<imię-nazwisko>') },
  ];
  return (
    <div className="site-stack">
      <h1>{t('Trzy aplikacje, jedno konto i te same dane')}</h1>
      <p className="lead">
        {t('Każda grupa ma własną aplikację: osobną nazwę, ikonę i menu. Wszystkie działają na tym samym serwerze — zmianę zapisaną w aplikacji lekarza od razu widać w placówce i u pacjenta (zgodnie z uprawnieniami i zgodami).')}
      </p>
      <div className="site-grid-3" id="zaloguj">
        {rows.map((r) => (
          <div key={r.id} className={`site-card site-app ${r.id}`}>
            <img src={APP_ICON[r.id as keyof typeof APP_ICON]} alt="" width={64} height={64} />
            <h3>{r.name}</h3>
            <p className="small muted">{r.who}</p>
            <p className="small">{r.entry}</p>
            <div className="row">
              <a className="btn sm" href={APPS.find((a) => a.id === r.id)!.href}>
                {t('Otwórz i zaloguj się')}
              </a>
              {store.data?.stores[r.variant].android && (
                <a className="btn secondary sm" href={store.data.stores[r.variant].android} rel="noopener noreferrer" target="_blank">
                  Google Play
                </a>
              )}
              {store.data?.stores[r.variant].ios && (
                <a className="btn secondary sm" href={store.data.stores[r.variant].ios} rel="noopener noreferrer" target="_blank">
                  App Store
                </a>
              )}
            </div>
            <p className="small muted">
              <Smartphone size={14} aria-hidden /> {t('Telefon: Android i iOS (identyfikator {b})', { b: r.bundle })}
            </p>
          </div>
        ))}
      </div>
      <section className="site-card">
        <h2>{t('Instalacja na telefonie i komputerze (PWA)')}</h2>
        <ol className="site-steps">
          <li>{t('Otwórz wybraną aplikację przyciskiem powyżej (albo adres placówki lub lekarza).')}</li>
          <li>{t('Android, Chrome, Edge: przycisk „Zainstaluj aplikację” albo menu przeglądarki → „Zainstaluj”.')}</li>
          <li>{t('iPhone i iPad (Safari): „Udostępnij” → „Do ekranu początkowego”.')}</li>
          <li>{t('Każda aplikacja instaluje się osobno, z własną ikoną. Możesz mieć wszystkie trzy, jeśli pełnisz kilka ról.')}</li>
        </ol>
        {inst.canInstall && (
          <Button icon={<Download size={16} />} onClick={() => void inst.install()}>
            {t('Zainstaluj Eternal Pacjent')}
          </Button>
        )}
      </section>
      <section className="site-card">
        <h2>{t('Wejście danej placówki i danego lekarza')}</h2>
        <p>{t('Placówka dostaje własny adres i kod QR (aplikacja z nazwą placówki), każdy lekarz — własny adres (aplikacja z jego nazwiskiem). Administrator znajdzie je w panelu: Administracja → Aplikacje i wejścia.')}</p>
      </section>
    </div>
  );
}

// --- cennik -------------------------------------------------------------------------------------------------------------

const PLAN_GROUPS: { id: 'lekarz' | 'placowka' | 'pacjent'; label: Text; plans: string[] }[] = [
  { id: 'lekarz', label: { pl: 'Dla lekarza i gabinetu', en: 'For doctors and practices' }, plans: ['solo', 'small'] },
  { id: 'placowka', label: { pl: 'Dla placówki', en: 'For clinics' }, plans: ['clinic', 'clinic-pro'] },
  { id: 'pacjent', label: { pl: 'Dla pacjenta', en: 'For patients' }, plans: ['patient'] },
];

export function SitePricingPage() {
  const { t } = useI18n();
  const site = useSite();
  const tx = useTx();
  const money = useMoney();
  const [group, setGroup] = useState<(typeof PLAN_GROUPS)[number]['id']>('placowka');
  const sk = SiteSkeleton({ q: site });
  if (sk) return sk;
  const p = site.data!.pricing;
  const shown = p.plans.filter((x) => PLAN_GROUPS.find((g) => g.id === group)!.plans.includes(x.id));
  const matrixPlans = p.plans.filter((x) => x.id !== 'patient');
  return (
    <div className="site-stack">
      <h1>{t('Cennik')}</h1>
      <div className="mk-tabs" role="tablist" aria-label={tx({ pl: 'Dla kogo', en: 'For whom' })}>
        {PLAN_GROUPS.map((g) => (
          <button key={g.id} type="button" role="tab" aria-selected={group === g.id} className={group === g.id ? 'on' : undefined} onClick={() => setGroup(g.id)}>
            {tx(g.label)}
          </button>
        ))}
      </div>
      <div className="site-plans">
        {shown.map((plan) => (
          <div key={plan.id} className={`site-card site-plan${plan.highlight ? ' hl' : ''}`}>
            {plan.highlight && <Badge kind="primary">{t('najczęściej wybierany w analizie')}</Badge>}
            <h3>{plan.name}</h3>
            <p className="small muted">{tx(plan.forWhom)}</p>
            <p className="site-price">
              {plan.priceTo === 0 ? t('0 zł') : t('{a}–{b} zł', { a: money(plan.priceFrom), b: money(plan.priceTo) })}
              {plan.priceTo > 0 && <span className="small muted"> {t('netto / mies.')}</span>}
            </p>
            <ul className="site-check">
              {plan.features.map((f) => (
                <li key={f.pl}>
                  <CheckCircle2 size={15} aria-hidden /> {tx(f)}
                </li>
              ))}
            </ul>
            {plan.priceTo > 0 && (
              <Link className="btn sm" to="/strona/kontakt?temat=cennik">
                {t('Zapytaj o ofertę')}
              </Link>
            )}
          </div>
        ))}
      </div>
      <Notice kind="warn">{tx(p.note)}</Notice>
      <section className="site-card">
        <h2>{tx({ pl: 'Porównanie pakietów', en: 'Plan comparison' })}</h2>
        <div className="mk-table-wrap">
          <table className="table mk-matrix">
            <thead>
              <tr>
                <th scope="col">{tx({ pl: 'Funkcja', en: 'Feature' })}</th>
                {matrixPlans.map((x) => (
                  <th key={x.id} scope="col" className={x.highlight ? 'hl' : undefined}>
                    {x.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PLAN_MATRIX.map((row) => (
                <tr key={row.feature.pl}>
                  <th scope="row">{tx(row.feature)}</th>
                  {matrixPlans.map((x) => {
                    const v = row.plans[x.id];
                    return (
                      <td key={x.id} className={x.highlight ? 'hl' : undefined}>
                        {v === true ? <CheckCircle2 size={16} aria-label={tx({ pl: 'tak', en: 'yes' })} className="pos" /> : v === false || v === undefined ? <span aria-label={tx({ pl: 'nie', en: 'no' })}>—</span> : tx(v)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="site-card">
        <h2>{t('Rozliczenia dodatkowe')}</h2>
        <table className="table">
          <tbody>
            {p.extras.map((x) => (
              <tr key={x.name.pl}>
                <th>{tx(x.name)}</th>
                <td>{tx(x.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="site-card">
        <h2>{tx({ pl: 'Pytania o cennik', en: 'Pricing questions' })}</h2>
        <div className="mk-faq">
          {FAQ.filter((x) => /koszt|cost|pacjent musi|patient need|wdrożenie|setup/i.test(x.q.pl + x.q.en)).map((x) => (
            <details key={x.q.pl}>
              <summary>{tx(x.q)}</summary>
              <p>{tx(x.a)}</p>
            </details>
          ))}
        </div>
      </section>
      <Link className="btn" to="/strona/kontakt?temat=cennik">
        {t('Zapytaj o ofertę')}
      </Link>
    </div>
  );
}

// --- ekonomia projektu --------------------------------------------------------------------------------------------------

const PRESETS = {
  mvp: { clinics: 5, patients: 400, queries: 4, scribe: 50, sms: 2000, fixed: 2472 },
  mlp: { clinics: 30, patients: 667, queries: 6, scribe: 90, sms: 2000, fixed: 4719 },
  final: { clinics: 150, patients: 1000, queries: 8, scribe: 140, sms: 2000, fixed: 14490 },
};

export function SiteEconomicsPage() {
  const { t } = useI18n();
  const site = useSite();
  const tx = useTx();
  const money = useMoney();
  const [v, setV] = useState({ ...PRESETS.mlp, price: 700, smsPass: true });
  const sk = SiteSkeleton({ q: site });
  if (sk) return sk;
  const e = site.data!.economics;
  if (!e) return <Notice>{t('Ta część strony jest wyłączona.')}</Notice>;
  const u = e.unitCosts;
  // ten sam wzór co arkusz W4: OCR 20% pacjentów × 3 strony × 40% skanów, 4 e-maile na pacjenta
  const perPatient = v.queries * u.llmPerQuery + 0.2 * 3 * 0.4 * u.ocrPerPage + 4 * u.email;
  const perClinic = v.patients * perPatient + v.scribe * 15 * u.sttPerMinute + (v.smsPass ? 0 : v.sms * u.sms);
  const cost = v.fixed + v.clinics * perClinic;
  const revenue = v.clinics * v.price;
  const margin = revenue - cost;
  const breakEven = v.price > perClinic ? Math.ceil(v.fixed / (v.price - perClinic)) : undefined;
  const num = (k: keyof typeof v, label: string, step = 1) => (
    <TextField label={label} type="number" min={0} step={step} value={String(v[k])} onChange={(ev) => setV({ ...v, [k]: Math.max(0, Number(ev.target.value) || 0) })} />
  );
  return (
    <div className="site-stack">
      <h1>{t('Ekonomia projektu')}</h1>
      {e.notes.map((n) => (
        <p key={n.pl} className="muted">
          {tx(n)}
        </p>
      ))}
      <section className="site-card">
        <h2>{t('Koszty zewnętrzne na etapach (zł miesięcznie)')}</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{t('Etap')}</th>
                <th className="num">{t('Placówki')}</th>
                <th className="num">{t('Aktywni użytkownicy')}</th>
                <th className="num">{t('Koszt zewnętrzny')}</th>
                <th className="num">{t('Na użytkownika')}</th>
                <th className="num">{t('Przychód przy {p} zł/placówkę', { p: e.avgSubscription })}</th>
                <th className="num">{t('Różnica')}</th>
              </tr>
            </thead>
            <tbody>
              {e.stages.map((s) => (
                <tr key={s.id}>
                  <th>{s.name}</th>
                  <td className="num">{money(s.clinics)}</td>
                  <td className="num">{money(s.activeUsers)}</td>
                  <td className="num">{money(s.total)}</td>
                  <td className="num">{s.perUser.toFixed(2)}</td>
                  <td className="num">{money(s.revenueAtAvg)}</td>
                  <td className={`num ${s.revenueAtAvg - s.total < 0 ? 'neg' : 'pos'}`}>{money(s.revenueAtAvg - s.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <details className="explain">
          <summary>{t('Z czego składa się koszt na każdym etapie')}</summary>
          {e.stages.map((s) => (
            <div key={s.id} style={{ marginTop: 8 }}>
              <strong>{s.name}</strong>
              <ul className="small">
                {s.costs.map((c) => (
                  <li key={c.key}>
                    {tx(c.label)}: {money(c.value)} {t('zł')}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </details>
      </section>
      <section className="site-card">
        <h2>
          <Calculator size={20} aria-hidden /> {t('Kalkulator')}
        </h2>
        <div className="row">
          {(['mvp', 'mlp', 'final'] as const).map((k) => (
            <Button key={k} size="sm" variant="secondary" onClick={() => setV({ ...v, ...PRESETS[k] })}>
              {k === 'mvp' ? 'MVP 2027' : k === 'mlp' ? 'MLP 2028' : 'FINAL 2029–30'}
            </Button>
          ))}
        </div>
        <div className="site-calc">
          {num('clinics', t('Liczba placówek'))}
          {num('price', t('Średni abonament (zł netto / mies.)'), 10)}
          {num('patients', t('Aktywni pacjenci na placówkę'), 10)}
          {num('queries', t('Zapytania AI na pacjenta / mies.'))}
          {num('scribe', t('Wizyty ze Scribe na placówkę / mies.'))}
          {num('sms', t('SMS na placówkę / mies.'), 50)}
          {num('fixed', t('Koszt stały platformy (zł / mies.)'), 100)}
          <Checkbox label={t('SMS refakturowane placówkom (poza kosztem platformy)')} checked={v.smsPass} onChange={(ev) => setV({ ...v, smsPass: ev.target.checked })} />
        </div>
        <div className="site-kpis" aria-live="polite">
          <div>
            <span className="small muted">{t('Przychód / mies.')}</span>
            <strong>{money(revenue)} zł</strong>
          </div>
          <div>
            <span className="small muted">{t('Koszt zewnętrzny / mies.')}</span>
            <strong>{money(cost)} zł</strong>
          </div>
          <div>
            <span className="small muted">{t('Wynik przed kosztami zespołu')}</span>
            <strong className={margin < 0 ? 'neg' : 'pos'}>{money(margin)} zł</strong>
          </div>
          <div>
            <span className="small muted">{t('Przychód roczny')}</span>
            <strong>{money(revenue * 12)} zł</strong>
          </div>
          <div>
            <span className="small muted">{t('Koszt zmienny na placówkę')}</span>
            <strong>{money(perClinic)} zł</strong>
          </div>
          <div>
            <span className="small muted">{t('Pokrycie kosztów zewnętrznych od')}</span>
            <strong>{breakEven !== undefined ? t('{n} placówek', { n: breakEven }) : '—'}</strong>
          </div>
        </div>
        <p className="small muted">
          {t('Ceny jednostkowe: zapytanie AI {a} zł, minuta transkrypcji {b} zł, strona OCR {c} zł, SMS {d} zł. Agregator danych z urządzeń poza kalkulatorem (płatny dodatek).', {
            a: u.llmPerQuery.toFixed(3),
            b: u.sttPerMinute.toFixed(3),
            c: u.ocrPerPage.toFixed(3),
            d: u.sms.toFixed(2),
          })}
        </p>
      </section>
      <section className="site-card">
        <h2>{t('Ceny wejściowe konkurencji')}</h2>
        <p className="small muted">{t('Według analizy rynku z 26.11.2026 — niezweryfikowane niezależnie.')}</p>
        <table className="table">
          <tbody>
            {e.competitors.map((c) => (
              <tr key={c.name}>
                <th>{c.name}</th>
                <td>{tx(c.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

// --- instrukcja ------------------------------------------------------------------------------------------------------------

export function SiteGuidePage() {
  const { t } = useI18n();
  const site = useSite();
  const tx = useTx();
  const sk = SiteSkeleton({ q: site });
  if (sk) return sk;
  return (
    <div className="site-stack">
      <h1>{t('Instrukcja')}</h1>
      {site.data!.guide.map((g) => (
        <section key={g.id} className="site-card" id={g.id}>
          <h2>{tx(g.title)}</h2>
          <ol className="site-steps">
            {g.steps.map((s) => (
              <li key={s.title.pl}>
                <strong>{tx(s.title)}.</strong> {tx(s.text)}
                {s.code && <pre className="site-code">{s.code}</pre>}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

// --- kontakt -------------------------------------------------------------------------------------------------------------------

export function SiteContactPage() {
  const { t, locale } = useI18n();
  const site = useSite();
  const tx = useTx();
  const [sp] = useSearchParams();
  const [f, setF] = useState({ name: '', email: '', phone: '', organization: '', role: '', topic: sp.get('temat') || 'pilot', message: '', newsletter: false, website: '' });
  const send = useMutation({
    mutationFn: () => post('/api/public/site/contact', { ...f, phone: f.phone || undefined, organization: f.organization || undefined, role: f.role || undefined, newsletterConsentVersion: site.data?.consents.newsletter.version, locale }),
  });
  const sk = SiteSkeleton({ q: site });
  if (sk) return sk;
  const d = site.data!;
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send.mutate();
  };
  return (
    <div className="site-stack">
      <h1>{t('Kontakt')}</h1>
      <p className="lead">{t('Pilotaż, pokaz, oferta, integracja przez API albo inwestycja — napisz, odpowiemy w ciągu 2 dni roboczych.')}</p>
      <div className="site-grid-2">
        <section className="site-card">
          {send.isSuccess ? (
            <Notice kind="ok" title={t('Dziękujemy!')}>
              {t('Wiadomość dotarła. Odpowiemy na podany adres e-mail.')} {f.newsletter && t('Zapis na newsletter potwierdzisz linkiem z e-maila.')}
            </Notice>
          ) : (
            <form className="stack" onSubmit={submit} noValidate>
              {send.isError && <Notice kind="danger">{errorMessage(send.error, t)}</Notice>}
              <TextField label={t('Imię i nazwisko')} value={f.name} onChange={set('name')} required autoComplete="name" />
              <TextField label={t('E-mail')} type="email" value={f.email} onChange={set('email')} required autoComplete="email" />
              <div className="grid-2">
                <TextField label={t('Telefon (opcjonalnie)')} value={f.phone} onChange={set('phone')} autoComplete="tel" />
                <TextField label={t('Placówka / firma (opcjonalnie)')} value={f.organization} onChange={set('organization')} autoComplete="organization" />
              </div>
              <TextField label={t('Rola (opcjonalnie)')} value={f.role} onChange={set('role')} placeholder={t('np. lekarz, właściciel placówki')} />
              <SelectField label={t('Temat')} value={f.topic} onChange={set('topic')}>
                {d.topics.map((x) => (
                  <option key={x.id} value={x.id}>
                    {tx(x.label)}
                  </option>
                ))}
              </SelectField>
              <TextArea label={t('Wiadomość')} value={f.message} onChange={set('message')} required rows={5} hint={t('Nie wpisuj danych o zdrowiu.')} />
              <div className="site-hp" aria-hidden="true">
                <label>
                  {t('Strona internetowa')}
                  <input tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} />
                </label>
              </div>
              {d.newsletterEnabled && <Checkbox label={tx(d.consents.newsletter.text)} checked={f.newsletter} onChange={(e) => setF({ ...f, newsletter: e.target.checked })} />}
              <p className="small muted">{tx(d.consents.contact.text)} <Link to="/strona/prywatnosc">{t('Polityka prywatności')}</Link></p>
              <Button type="submit" icon={<Send size={16} />} loading={send.isPending} disabled={!f.name || !f.email || f.message.length < 5}>
                {t('Wyślij')}
              </Button>
            </form>
          )}
        </section>
        <section className="site-card">
          <h2>{t('Dane kontaktowe')}</h2>
          <p>
            <strong>{d.company.name}</strong>
            <br />
            {d.company.address}
          </p>
          <p>
            <Mail size={15} aria-hidden /> <a href={`mailto:${d.company.email}`}>{d.company.email}</a>
            {d.company.phone && (
              <>
                <br />
                {d.company.phone}
              </>
            )}
          </p>
          <p className="small muted">
            {t('Ochrona danych')}: <a href={`mailto:${d.company.dpoEmail}`}>{d.company.dpoEmail}</a>
          </p>
          <p className="small muted">{t('Pacjenci w sprawie wizyt i wyników — prosimy o kontakt bezpośrednio z placówką.')}</p>
        </section>
      </div>
    </div>
  );
}

// --- newsletter ---------------------------------------------------------------------------------------------------------------

export function NewsletterForm({ source, compact }: { source: string; compact?: boolean }) {
  const { t, locale } = useI18n();
  const site = useSite();
  const tx = useTx();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const sub = useMutation({ mutationFn: () => post('/api/public/newsletter', { email, consent, consentVersion: site.data?.consents.newsletter.version, source, locale }) });
  if (!site.data?.newsletterEnabled) return null;
  if (sub.isSuccess) return <Notice kind="ok">{t('Sprawdź skrzynkę — wysłaliśmy link potwierdzający zapis. Bez potwierdzenia nie wyślemy nic więcej.')}</Notice>;
  return (
    <form
      className={compact ? 'stack site-nl compact' : 'stack site-nl'}
      onSubmit={(e) => {
        e.preventDefault();
        sub.mutate();
      }}
      noValidate
    >
      {sub.isError && <Notice kind="danger">{errorMessage(sub.error, t)}</Notice>}
      <TextField label={t('E-mail')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      <Checkbox label={<span className="small">{tx(site.data.consents.newsletter.text)}</span>} checked={consent} onChange={(e) => setConsent(e.target.checked)} />
      <Button type="submit" size="sm" icon={<Mail size={15} />} disabled={!email.includes('@') || !consent} loading={sub.isPending}>
        {t('Zapisz się')}
      </Button>
    </form>
  );
}

export function SiteNewsletterPage() {
  const { t } = useI18n();
  const [sp] = useSearchParams();
  const token = sp.get('potwierdz');
  const code = sp.get('wypisz');
  const confirm = useMutation({ mutationFn: () => post<{ status: string }>('/api/public/newsletter/confirm', { token }) });
  const unsub = useMutation({ mutationFn: () => post<{ status: string }>('/api/public/newsletter/unsubscribe', { code }) });
  useEffect(() => {
    if (token) confirm.mutate();
    else if (code) unsub.mutate();
    // jednorazowo przy otwarciu linku z e-maila
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, code]);
  return (
    <div className="site-stack">
      <h1>{t('Newsletter')}</h1>
      {token && (confirm.isPending ? <Skeleton count={1} /> : confirm.isSuccess ? <Notice kind="ok">{t('Zapis potwierdzony. Dziękujemy!')}</Notice> : confirm.isError ? <Notice kind="danger">{t('Link potwierdzający jest nieprawidłowy albo wygasł. Zapisz się ponownie.')}</Notice> : null)}
      {code && (unsub.isPending ? <Skeleton count={1} /> : unsub.isSuccess ? <Notice kind="ok">{t('Wypisaliśmy Twój adres z newslettera.')}</Notice> : unsub.isError ? <Notice kind="danger">{t('Link do wypisania jest nieprawidłowy.')}</Notice> : null)}
      {!token && !code && (
        <section className="site-card">
          <p className="muted">{t('Nowe funkcje, pilotaże i wydarzenia — nie częściej niż raz w miesiącu.')}</p>
          <NewsletterForm source="strona" />
        </section>
      )}
    </div>
  );
}

// --- dokumenty ------------------------------------------------------------------------------------------------------------

interface LegalDocResp {
  id: string;
  version: string;
  effective: string;
  title: Text;
  sections: { heading: string; paragraphs: string[] }[];
  draftNote: Text;
  company: 'draft' | 'complete';
}

export function SiteLegalPage({ id }: { id?: 'regulamin' | 'prywatnosc' | 'cookies' }) {
  const { t, locale } = useI18n();
  const params = useParams();
  const docId = id ?? params.doc ?? 'regulamin';
  const tx = useTx();
  const q = useQuery({ queryKey: ['legal', docId], queryFn: () => get<LegalDocResp>(`/api/public/site/legal/${docId}`) });
  if (q.isLoading) return <Skeleton />;
  if (q.error) return <QueryError error={q.error} retry={() => q.refetch()} />;
  const d = q.data!;
  return (
    <article className="site-stack site-legal">
      <div className="row-between">
        <h1>{tx(d.title)}</h1>
        <Button variant="ghost" size="sm" icon={<Printer size={16} />} onClick={() => window.print()}>
          {t('Drukuj')}
        </Button>
      </div>
      <p className="small muted">
        {t('Wersja {v}, obowiązuje od {d}', { v: d.version, d: d.effective.split('-').reverse().join('.') })}
      </p>
      <Notice kind="warn">{tx(d.draftNote)}</Notice>
      {locale === 'en' && <Notice>{t('The legal documents are published in Polish.')}</Notice>}
      {d.sections.map((s) => (
        <section key={s.heading}>
          <h2>{s.heading}</h2>
          {s.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </section>
      ))}
    </article>
  );
}

export function SiteConsentsPage() {
  const { t } = useI18n();
  const site = useSite();
  const tx = useTx();
  const cfg = useQuery({ queryKey: ['public-config-consents'], queryFn: () => get<{ consents: { type: string; required: boolean; label: Text }[]; consentPolicyVersion: string }>('/api/public/config') });
  const sk = SiteSkeleton({ q: site });
  if (sk) return sk;
  const d = site.data!;
  return (
    <div className="site-stack">
      <h1>{t('Zgody')}</h1>
      <p className="lead">{t('Każda zgoda jest dobrowolna, osobna i niezaznaczona domyślnie; zapisujemy jej treść i wersję. Wycofanie jest tak samo proste jak wyrażenie.')}</p>
      {[d.consents.newsletter, d.consents.contact].map((c) => (
        <section key={c.id} className="site-card">
          <h2>{tx(c.title)}</h2>
          <p>{tx(c.text)}</p>
          <p className="small muted">
            {t('Wersja')}: {c.version}
          </p>
        </section>
      ))}
      <section className="site-card">
        <h2>{t('Zgody w aplikacji Eternal Pacjent')}</h2>
        <p className="small muted">{t('Wyrażasz je przy zakładaniu konta, a zmieniasz w aplikacji: Konto → Prywatność i zgody. Wersja zasad: {v}.', { v: cfg.data?.consentPolicyVersion ?? '—' })}</p>
        <ul className="site-check">
          {cfg.data?.consents.map((c) => (
            <li key={c.type}>
              <CheckCircle2 size={15} aria-hidden /> {tx(c.label)} {c.required ? <strong>({t('wymagana do założenia konta')})</strong> : <span className="muted">({t('dobrowolna')})</span>}
            </li>
          ))}
        </ul>
        <p className="small muted">{t('Zgody na udostępnienie dokumentów placówce (link SMS) i na nagranie wizyty (Scribe) zbieramy osobno, w chwili, gdy są potrzebne.')}</p>
      </section>
    </div>
  );
}
