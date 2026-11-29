import { ArrowRight, CheckCircle2, CircleDashed, Lock, PlugZap, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { APP_ICON } from '../lib/appIcons';
import { CTA, FAQ, FEATURES, HERO, INTEGRATIONS, PROFILES, SECURITY, SEGMENTS, SHOTS, STEPS, TRUST, type Feature, type IntegrationState, type Text } from './marketing';
import { NewsletterForm, useSite } from './SitePages';
import './site.css';

/**
 * Strona główna i „Funkcje” w układzie stron systemów gabinetowych (nagłówek ze zrzutem, ścieżki dla grup, przegląd
 * funkcji, profile, integracje, bezpieczeństwo, jak zacząć, cennik, FAQ, wezwanie do działania). Treść: marketing.ts.
 */

function useTx() {
  const { locale } = useI18n();
  return (x: Text) => (locale === 'en' ? x.en : x.pl);
}

const FICTIONAL: Text = { pl: 'Zrzut z aplikacji, dane fikcyjne', en: 'App screenshot, fictional data' };

/** Zrzut aplikacji w ramce okna przeglądarki albo telefonu. */
export function Shot({ src, alt, phone, caption = true }: { src: string; alt: Text; phone?: boolean; caption?: boolean }) {
  const tx = useTx();
  return (
    <figure className={phone ? 'mk-phone' : 'mk-browser'}>
      {!phone && (
        <div className="mk-browser-bar" aria-hidden>
          <i />
          <i />
          <i />
        </div>
      )}
      <img src={src} alt={tx(alt)} loading="lazy" decoding="async" />
      {caption && <figcaption className="sr-only">{tx(FICTIONAL)}</figcaption>}
    </figure>
  );
}

function Hero() {
  const tx = useTx();
  return (
    <section className="mk-hero">
      <div className="mk-hero-text">
        <p className="mk-eyebrow">{tx(HERO.eyebrow)}</p>
        <h1>{tx(HERO.title)}</h1>
        <p className="lead">{tx(HERO.lead)}</p>
        <div className="row">
          <Link className="btn lg" to="/strona/kontakt?temat=demo">
            {tx(HERO.primary)} <ArrowRight size={16} aria-hidden />
          </Link>
          <Link className="btn lg secondary" to="/strona/funkcje">
            {tx(HERO.secondary)}
          </Link>
        </div>
        <p className="small muted">{tx(HERO.note)}</p>
      </div>
      <div className="mk-hero-visual">
        <Shot src={SHOTS.lekarzKolejka} alt={{ pl: 'Kolejka pacjentów w aplikacji Eternal Lekarz', en: 'Patient queue in the Eternal Doctor app' }} />
        <div className="mk-hero-phone">
          <Shot phone src={SHOTS.pacjentStart} alt={{ pl: 'Aplikacja Eternal Pacjent na telefonie', en: 'Eternal Patient app on a phone' }} />
        </div>
        <p className="mk-shot-note small muted">{tx(FICTIONAL)}</p>
      </div>
    </section>
  );
}

function Trust() {
  const tx = useTx();
  return (
    <ul className="mk-trust" aria-label={tx({ pl: 'Najważniejsze cechy', en: 'Key facts' })}>
      {TRUST.map((x) => (
        <li key={x.pl}>
          <ShieldCheck size={16} aria-hidden /> {tx(x)}
        </li>
      ))}
    </ul>
  );
}

function Segments() {
  const tx = useTx();
  return (
    <section className="mk-section">
      <h2 className="mk-h2">{tx({ pl: 'Jedno rozwiązanie, trzy aplikacje', en: 'One solution, three apps' })}</h2>
      <p className="mk-sub">{tx({ pl: 'Każda grupa ma własną aplikację z własnym menu. Dane są te same i zsynchronizowane na żywo.', en: 'Each group has its own app with its own menu. The data is the same and synchronised live.' })}</p>
      <div className="site-grid-3">
        {SEGMENTS.map((s) => (
          <div key={s.id} className={`site-card mk-seg site-app ${s.id}`}>
            <div className="row" style={{ gap: 12 }}>
              <img src={APP_ICON[s.id]} alt="" width={48} height={48} />
              <div>
                <h3>{tx(s.title)}</h3>
                <p className="small muted" style={{ margin: 0 }}>
                  {tx(s.lead)}
                </p>
              </div>
            </div>
            <ul className="site-check">
              {s.points.map((p) => (
                <li key={p.pl}>
                  <CheckCircle2 size={15} aria-hidden /> {tx(p)}
                </li>
              ))}
            </ul>
            <Link to={s.href} className="mk-more">
              {tx(s.cta)} <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

function FeatureRow({ f, flip }: { f: Feature; flip: boolean }) {
  const tx = useTx();
  return (
    <section id={f.id} className={`mk-feature${flip ? ' flip' : ''}`}>
      <div className="mk-feature-text">
        <p className="mk-eyebrow">{tx(f.kicker)}</p>
        <h2>{tx(f.title)}</h2>
        <p>{tx(f.text)}</p>
        <ul className="site-check">
          {f.points.map((p) => (
            <li key={p.pl}>
              <CheckCircle2 size={15} aria-hidden /> {tx(p)}
            </li>
          ))}
        </ul>
      </div>
      <div className={`mk-feature-visual${f.phone ? ' phone' : ''}`}>
        <Shot src={f.shot} alt={f.alt} phone={f.phone} />
      </div>
    </section>
  );
}

function Features({ only }: { only?: string[] }) {
  const list = only ? FEATURES.filter((f) => only.includes(f.id)) : FEATURES;
  return (
    <div className="mk-features">
      {list.map((f, i) => (
        <FeatureRow key={f.id} f={f} flip={i % 2 === 1} />
      ))}
    </div>
  );
}

function Profiles() {
  const tx = useTx();
  return (
    <section className="mk-section">
      <h2 className="mk-h2">{tx({ pl: 'Dopasowane do Twojej specjalizacji', en: 'Fitted to your specialty' })}</h2>
      <p className="mk-sub">{tx({ pl: 'Profil placówki dodaje usługi, wymagane dokumenty, szablony notatek i moduły — można łączyć kilka profili.', en: 'A clinic profile adds services, required documents, note templates and modules — several profiles can be combined.' })}</p>
      <div className="mk-profiles">
        {PROFILES.map((p) => (
          <div key={p.name.pl} className="mk-profile">
            <strong>{tx(p.name)}</strong>
            <span className="small muted">{tx(p.text)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

const STATE: Record<IntegrationState, { label: Text; cls: string }> = {
  works: { label: { pl: 'działa od razu', en: 'works out of the box' }, cls: 'ok' },
  key: { label: { pl: 'po podłączeniu konta dostawcy', en: 'after connecting the provider account' }, cls: 'key' },
  planned: { label: { pl: 'w planie', en: 'planned' }, cls: 'plan' },
};

function Integrations() {
  const tx = useTx();
  return (
    <section className="mk-section">
      <h2 className="mk-h2">
        <PlugZap size={22} aria-hidden /> {tx({ pl: 'Integracje', en: 'Integrations' })}
      </h2>
      <p className="mk-sub">{tx({ pl: 'Klucze dostawców tylko na serwerze placówki. Stan każdej integracji widać w panelu administratora.', en: 'Provider keys only on the clinic’s server. The state of each integration is shown in the admin panel.' })}</p>
      <div className="mk-integrations">
        {INTEGRATIONS.map((x) => (
          <div key={x.name} className="mk-integration">
            <strong>{x.name}</strong>
            <span className="small muted">{tx(x.what)}</span>
            <span className={`mk-state ${STATE[x.state].cls}`}>
              {x.state === 'planned' ? <CircleDashed size={13} aria-hidden /> : <CheckCircle2 size={13} aria-hidden />} {tx(STATE[x.state].label)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Security() {
  const tx = useTx();
  return (
    <section className="mk-section mk-band">
      <h2 className="mk-h2">
        <Lock size={22} aria-hidden /> {tx({ pl: 'Bezpieczeństwo i zgodność', en: 'Security and compliance' })}
      </h2>
      <div className="mk-security">
        {SECURITY.map((x) => (
          <div key={x.title.pl}>
            <h3>{tx(x.title)}</h3>
            <p className="small">{tx(x.text)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Steps() {
  const tx = useTx();
  return (
    <section className="mk-section">
      <h2 className="mk-h2">{tx({ pl: 'Jak zacząć', en: 'How to start' })}</h2>
      <ol className="mk-steps">
        {STEPS.map((s, i) => (
          <li key={s.title.pl}>
            <span className="mk-step-n" aria-hidden>
              {i + 1}
            </span>
            <h3>{tx(s.title)}</h3>
            <p className="small">{tx(s.text)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function PricingTeaser() {
  const tx = useTx();
  const { locale } = useI18n();
  const site = useSite();
  const plans = site.data?.pricing.plans.filter((p) => ['solo', 'clinic', 'clinic-pro'].includes(p.id)) ?? [];
  if (!plans.length) return null;
  const n = new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'pl-PL');
  return (
    <section className="mk-section">
      <h2 className="mk-h2">{tx({ pl: 'Cennik bez niespodzianek', en: 'Pricing without surprises' })}</h2>
      <p className="mk-sub">{tx({ pl: 'Aplikacja pacjenta bezpłatna. SMS i transkrypcje według zużycia. Ceny netto — propozycja do potwierdzenia w pilotażu.', en: 'The patient app is free. SMS and transcriptions by usage. Net prices — a proposal to confirm in the pilot.' })}</p>
      <div className="site-grid-3">
        {plans.map((p) => (
          <div key={p.id} className={`site-card site-plan${p.highlight ? ' hl' : ''}`}>
            <h3>{p.name}</h3>
            <p className="small muted">{tx(p.forWhom)}</p>
            <p className="site-price">
              {tx({ pl: `od ${n.format(p.priceFrom)} zł`, en: `from PLN ${n.format(p.priceFrom)}` })} <span className="small muted">{tx({ pl: 'netto / mies.', en: 'net / month' })}</span>
            </p>
          </div>
        ))}
      </div>
      <Link className="mk-more" to="/strona/cennik">
        {tx({ pl: 'Pełny cennik i porównanie pakietów', en: 'Full pricing and plan comparison' })} <ArrowRight size={14} aria-hidden />
      </Link>
    </section>
  );
}

export function FaqList({ items = FAQ }: { items?: typeof FAQ }) {
  const tx = useTx();
  return (
    <section className="mk-section">
      <h2 className="mk-h2">{tx({ pl: 'Najczęstsze pytania', en: 'Frequently asked questions' })}</h2>
      <div className="mk-faq">
        {items.map((x) => (
          <details key={x.q.pl}>
            <summary>{tx(x.q)}</summary>
            <p>{tx(x.a)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function CtaBand() {
  const tx = useTx();
  return (
    <section className="mk-cta">
      <div>
        <h2>{tx(CTA.title)}</h2>
        <p>{tx(CTA.text)}</p>
      </div>
      <div className="row">
        <Link className="btn lg" to="/strona/kontakt?temat=demo">
          {tx(CTA.primary)} <ArrowRight size={16} aria-hidden />
        </Link>
        <Link className="btn lg secondary" to="/strona/cennik">
          {tx(CTA.secondary)}
        </Link>
      </div>
    </section>
  );
}

export function SiteHomePage() {
  const tx = useTx();
  const site = useSite();
  return (
    <div className="site-stack mk">
      <Hero />
      <Trust />
      <Segments />
      <Features only={['przed-wizyta', 'wizyta', 'scribe', 'pacjent']} />
      <Profiles />
      <Integrations />
      <Security />
      <PricingTeaser />
      <Steps />
      <FaqList />
      <CtaBand />
      {site.data?.newsletterEnabled && (
        <section className="site-card">
          <h2>{tx({ pl: 'Newsletter', en: 'Newsletter' })}</h2>
          <p className="muted">{tx({ pl: 'Nowe funkcje, pilotaże i wydarzenia — nie częściej niż raz w miesiącu.', en: 'New features, pilots and events — no more than once a month.' })}</p>
          <NewsletterForm source="start" />
        </section>
      )}
    </div>
  );
}

const MORE: { title: Text; items: Text[] }[] = [
  {
    title: { pl: 'Rejestracja i kalendarz', en: 'Reception and calendar' },
    items: [
      { pl: 'Kalendarz dnia dla każdego lekarza, rezerwacja telefoniczna, statusy wizyt', en: 'Day calendar per doctor, phone bookings, visit statuses' },
      { pl: 'Grafik z przerwami, dni ustawowo wolne, blokady czasu', en: 'Schedules with breaks, public holidays, time blocks' },
      { pl: 'Rezerwacja online przez pacjenta, lista oczekujących na wcześniejszy termin', en: 'Online booking by patients, a waiting list for earlier slots' },
      { pl: 'Przypomnienia 24 h i 2 h przed wizytą tylko kanałami, na które pacjent się zgodził', en: 'Reminders 24 h and 2 h before the visit only via channels the patient agreed to' },
    ],
  },
  {
    title: { pl: 'Dokumentacja i wyniki', en: 'Records and results' },
    items: [
      { pl: 'Wyniki z kodami LOINC, załączniki PDF i zdjęcia, oś czasu wersji', en: 'Results with LOINC codes, PDF and image attachments, version timeline' },
      { pl: 'Opisy badań zatwierdzone przez lekarza — co się mierzy, bez oceny', en: 'Test descriptions approved by a doctor — what is measured, no assessment' },
      { pl: 'Raport okresowy pomiarów i eksport CSV/FHIR', en: 'Periodic measurement report and CSV/FHIR export' },
      { pl: 'Rozpoznania ICD-10 wybierane przez lekarza ze słownika', en: 'ICD-10 diagnoses chosen by the doctor from a dictionary' },
    ],
  },
  {
    title: { pl: 'Komunikacja', en: 'Communication' },
    items: [
      { pl: 'Wiadomości z pacjentem w wątkach, ostrzeżenie o numerze 112', en: 'Threaded messages with patients, a 112 emergency notice' },
      { pl: 'Teleporady z poczekalnią', en: 'Teleconsultations with a waiting room' },
      { pl: 'Wywiady przed wizytą i ankiety po wynikach', en: 'Pre-visit questionnaires and post-result surveys' },
      { pl: 'Powiadomienia bez danych o zdrowiu poza aplikacją', en: 'Notifications without health data outside the app' },
    ],
  },
  {
    title: { pl: 'Administracja', en: 'Administration' },
    items: [
      { pl: 'Personel, role, zaproszenia, logowanie dwuetapowe', en: 'Staff, roles, invitations, two-step sign-in' },
      { pl: 'Włączanie modułów i profili placówki', en: 'Switching modules and clinic profiles on' },
      { pl: 'Mierniki pilotażu i raport miesięczny', en: 'Pilot metrics and a monthly report' },
      { pl: 'Aplikacje i wejścia: linki i kody QR dla pacjentów, placówki i lekarzy', en: 'Apps and entries: links and QR codes for patients, the clinic and doctors' },
    ],
  },
];

export function SiteFeaturesPage() {
  const tx = useTx();
  return (
    <div className="site-stack mk">
      <section className="mk-page-head">
        <p className="mk-eyebrow">{tx({ pl: 'Funkcje', en: 'Features' })}</p>
        <h1>{tx({ pl: 'Wszystko, czego potrzebuje wizyta — przed, w trakcie i po', en: 'Everything a visit needs — before, during and after' })}</h1>
        <p className="lead">{tx({ pl: 'Eternal porządkuje drogę pacjenta przez placówkę: materiały przed wizytą, fakty w gabinecie, notatka i karta po wizycie, programy badań w kolejnych miesiącach.', en: 'Eternal organises the patient’s path through the clinic: materials before the visit, facts in the consulting room, the note and card after the visit, test programmes in the months that follow.' })}</p>
        <nav className="mk-jump" aria-label={tx({ pl: 'Przejdź do funkcji', en: 'Jump to a feature' })}>
          {FEATURES.map((f) => (
            <a key={f.id} href={`#${f.id}`}>
              {tx(f.kicker)}
            </a>
          ))}
        </nav>
      </section>
      <Features />
      <section className="mk-section">
        <h2 className="mk-h2">{tx({ pl: 'Więcej funkcji', en: 'More features' })}</h2>
        <div className="mk-more-grid">
          {MORE.map((g) => (
            <div key={g.title.pl} className="site-card">
              <h3>{tx(g.title)}</h3>
              <ul className="site-check">
                {g.items.map((x) => (
                  <li key={x.pl}>
                    <CheckCircle2 size={15} aria-hidden /> {tx(x)}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <section className="mk-gallery">
        <Shot src={SHOTS.lekarzRaport} alt={{ pl: 'Raport faktów', en: 'Facts report' }} />
        <Shot src={SHOTS.placowkaKalendarz} alt={{ pl: 'Kalendarz placówki', en: 'Clinic calendar' }} />
        <div className="mk-gallery-phones">
          <Shot phone src={SHOTS.pacjentWyniki} alt={{ pl: 'Wyniki w aplikacji pacjenta', en: 'Results in the patient app' }} />
          <Shot phone src={SHOTS.pacjentUdostepnianie} alt={{ pl: 'Udostępnianie w aplikacji pacjenta', en: 'Sharing in the patient app' }} />
        </div>
      </section>
      <p className="small muted">{tx(FICTIONAL)}</p>
      <Integrations />
      <Security />
      <CtaBand />
    </div>
  );
}
