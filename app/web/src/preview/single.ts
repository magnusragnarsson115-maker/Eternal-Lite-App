/**
 * Podgląd jednej aplikacji: cztery osobne strony (Strona projektu, Eternal Pacjent, Eternal Placówka, Eternal Lekarz)
 * z tego samego pakietu. Plik index.html każdej z nich ustawia `window.ETERNAL_PREVIEW = { app, links? }` przed
 * wczytaniem skryptu; bez tego podgląd pokazuje wszystko naraz (dotychczasowy wspólny podgląd).
 */
import type { Text } from './modules';

export type PreviewApp = 'strona' | 'pacjent' | 'placowka' | 'lekarz';

interface PreviewConfig {
  app?: PreviewApp;
  /** adresy pozostałych podglądów — linki „Otwórz” prowadzą wtedy do właściwej aplikacji */
  links?: Partial<Record<PreviewApp, string>>;
}

const cfg = ((window as unknown as { ETERNAL_PREVIEW?: PreviewConfig }).ETERNAL_PREVIEW ?? {}) as PreviewConfig;

export const PREVIEW_APP: PreviewApp | undefined = cfg.app && ['strona', 'pacjent', 'placowka', 'lekarz'].includes(cfg.app) ? cfg.app : undefined;

interface AppDef {
  name: Text;
  /** ekran startowy */
  route: string;
  /** konto pokazowe na start (null — bez logowania) */
  persona: string | null;
  /** konta tej aplikacji */
  personas: string[];
  /** ekrany bez logowania, które należą do tej aplikacji */
  anon: (route: string) => boolean;
  /** tryb panelu personelu (sessionStorage 'eternal.app') */
  staffApp?: 'placowka' | 'lekarz';
  intro: Text;
}

export const APP_DEFS: Record<PreviewApp, AppDef> = {
  strona: {
    name: { pl: 'Strona projektu', en: 'Project website' },
    route: '/strona',
    persona: null,
    personas: [],
    anon: (r) => r.startsWith('/strona'),
    intro: {
      pl: 'Strona projektu Eternal: aplikacje, cennik, ekonomia projektu z kalkulatorem, instrukcja, kontakt, newsletter, regulamin, polityka prywatności, cookies i zgody.',
      en: 'The Eternal project website: apps, pricing, project economics with a calculator, guide, contact, newsletter, terms, privacy policy, cookies and consents.',
    },
  },
  pacjent: {
    name: { pl: 'Eternal Pacjent', en: 'Eternal Patient' },
    route: '/',
    persona: 'patient',
    personas: ['patient', 'maria', 'karolina'],
    anon: (r) => r === '/logowanie',
    intro: {
      pl: 'Aplikacja pacjenta: wyniki i dokumenty, wizyty, programy badań, wiadomości, udostępnianie na czas, „Kto oglądał moje dane”, Eternal ID. Konta: Anna Kowalska, Maria, Karolina (klinika estetyczna).',
      en: 'The patient app: results and documents, visits, test programmes, messages, time-limited sharing, “Who viewed my data”, Eternal ID. Accounts: Anna Kowalska, Maria, Karolina (aesthetic clinic).',
    },
  },
  placowka: {
    name: { pl: 'Eternal Placówka', en: 'Eternal Clinic' },
    route: '/panel?app=placowka',
    persona: 'reception',
    personas: ['reception', 'admin', 'doctor', 'cardio', 'aesthetic'],
    anon: (r) => r.startsWith('/placowka/'),
    staffApp: 'placowka',
    intro: {
      pl: 'Aplikacja placówki: rejestracja, kalendarz, skrzynka materiałów, pacjenci, programy badań, profile placówki, administracja, API partnerów. Konta: rejestracja, administrator i lekarze.',
      en: 'The clinic app: reception, calendar, materials inbox, patients, test programmes, clinic profiles, administration, partner API. Accounts: reception, administrator and doctors.',
    },
  },
  lekarz: {
    name: { pl: 'Eternal Lekarz', en: 'Eternal Doctor' },
    route: '/panel?app=lekarz',
    persona: 'doctor',
    personas: ['doctor', 'cardio', 'aesthetic'],
    anon: (r) => r.startsWith('/lekarz/'),
    staffApp: 'lekarz',
    intro: {
      pl: 'Aplikacja lekarza: kolejka pacjentów, karta pacjenta i Medical Snapshot, raport faktów, Scribe z notatką do zatwierdzenia, biomarkery, wiadomości. Konta: lek. Anna Nowicka, dr n. med. Piotr Zieliński (kardiologia), lekarka kliniki estetycznej.',
      en: 'The doctor app: patient queue, patient chart and Medical Snapshot, facts report, Scribe with a note to approve, biomarkers, messages. Accounts: Dr Anna Nowicka, Dr Piotr Zieliński (cardiology), the aesthetic clinic doctor.',
    },
  },
};

/** Czy przycisk przewodnika (konto + ekran) należy do tej aplikacji. Bez trybu jednej aplikacji — wszystko. */
export function belongs(persona: string, route: string): boolean {
  if (!PREVIEW_APP) return true;
  const def = APP_DEFS[PREVIEW_APP];
  if (def.personas.includes(persona)) return !(PREVIEW_APP === 'lekarz' && route.startsWith('/panel/admin'));
  return persona === 'anon' && def.anon(route);
}

/** Tryb panelu personelu dla tej aplikacji (Eternal Placówka albo Eternal Lekarz). */
export function applyStaffMode(): void {
  if (!PREVIEW_APP) return;
  const mode = APP_DEFS[PREVIEW_APP].staffApp;
  try {
    if (mode) sessionStorage.setItem('eternal.app', mode);
    else sessionStorage.removeItem('eternal.app');
  } catch {
    /* tryb prywatny */
  }
}

/** Link w aplikacji prowadzący do innej z czterech aplikacji (np. „Otwórz” na stronie projektu). */
function targetApp(href: string): PreviewApp | undefined {
  const u = new URL(href, 'http://preview.local');
  if (u.origin !== 'http://preview.local') return undefined;
  const p = u.pathname;
  const app = u.searchParams.get('app');
  if (p.startsWith('/strona')) return 'strona';
  if (p.startsWith('/lekarz/') || (p.startsWith('/panel') && app === 'lekarz')) return 'lekarz';
  if (p.startsWith('/placowka/') || p.startsWith('/panel')) return 'placowka';
  if (p === '/' || p === '/logowanie' || p === '/rejestracja') return 'pacjent';
  return undefined;
}

/** Kliknięcie linku do innej aplikacji otwiera jej osobny podgląd w nowej karcie. */
export function interceptAppLinks(): void {
  if (!PREVIEW_APP || !cfg.links) return;
  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute('href') ?? '';
      if (!href.startsWith('/')) return;
      const app = targetApp(href);
      const link = app && app !== PREVIEW_APP ? cfg.links?.[app] : undefined;
      if (!link) return;
      e.preventDefault();
      e.stopPropagation();
      window.open(link, '_blank', 'noopener');
    },
    true,
  );
}
