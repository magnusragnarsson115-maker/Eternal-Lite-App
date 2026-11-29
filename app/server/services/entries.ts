import QRCode from 'qrcode';
import { PHYSICIAN_PROFESSIONS } from '../content/clinicProfiles.js';
import { config } from '../config.js';
import { runInScope } from '../tenancy.js';
import { getClinicSettings, listPractitioners } from './directory.js';
import { listOrganizations } from './orgs.js';

/**
 * Trzy osobne wejścia do jednej aplikacji — dla pacjentów, placówek i lekarzy. Wspólny serwer, konta i dane
 * (zmiany widać od razu we wszystkich wejściach), ale osobna nazwa, ikona, kolor, manifest PWA, menu i aplikacja
 * mobilna (wariant Expo z własnym identyfikatorem w sklepie).
 *
 * - Eternal Pacjent — `/` (manifest `/manifest/pacjent.webmanifest`).
 * - Eternal Placówka — panel placówki; wejście danej placówki `/placowka/<klucz>` (nazwa placówki w aplikacji).
 * - Eternal Lekarz — widok lekarza (kolejka, wizyty, Scribe, wiadomości); wejście danego lekarza `/lekarz/<klucz>`.
 * Klucz to identyfikator albo skrót nazwy (bez polskich znaków), np. `centrum-medyczne-eternal`, `anna-nowicka`.
 */

export type AppId = 'pacjent' | 'placowka' | 'lekarz';
export const APP_IDS: AppId[] = ['pacjent', 'placowka', 'lekarz'];

export interface AppDef {
  id: AppId;
  name: string;
  short: string;
  description: string;
  theme: string;
  background: string;
  /** wariant aplikacji mobilnej (APP_VARIANT) i identyfikator w sklepach */
  mobileVariant: 'patient' | 'clinic' | 'doctor';
  bundleId: string;
}

export const APPS: Record<AppId, AppDef> = {
  pacjent: {
    id: 'pacjent',
    name: 'Eternal Pacjent',
    short: 'Pacjent',
    description: 'Wyniki, wizyty, programy badań i wiadomości z Twojej placówki.',
    theme: '#6b46c1',
    background: '#f6f3fb',
    mobileVariant: 'patient',
    bundleId: 'pl.eternal.app',
  },
  placowka: {
    id: 'placowka',
    name: 'Eternal Placówka',
    short: 'Placówka',
    description: 'Rejestracja, kalendarz, materiały od pacjentów, programy badań i administracja placówki.',
    theme: '#0e6f78',
    background: '#f3f6f7',
    mobileVariant: 'clinic',
    bundleId: 'pl.eternal.placowka',
  },
  lekarz: {
    id: 'lekarz',
    name: 'Eternal Lekarz',
    short: 'Lekarz',
    description: 'Kolejka pacjentów, wizyty, raport faktów, Scribe i wiadomości lekarza.',
    theme: '#1e3a6e',
    background: '#f2f4f9',
    mobileVariant: 'doctor',
    bundleId: 'pl.eternal.lekarz',
  },
};

export function slugify(s: string): string {
  return s
    .replace(/[łŁ]/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/** Nazwisko bez tytułu (lek., dr, prof., mgr…) — do krótkiego adresu lekarza. */
export function doctorSlug(name: string): string {
  return slugify(name.replace(/^((lek\.|dr|prof\.|mgr|hab\.|n\. med\.|dent\.|fizjoter\.)\s*)+/i, ''));
}

export interface ClinicEntry {
  key: string;
  orgId: string;
  name: string;
  phone?: string;
  address?: string;
}

export interface DoctorEntry {
  key: string;
  practitionerId: string;
  name: string;
  specialty?: string;
  orgId: string;
  orgName: string;
  orgKey: string;
}

export async function clinicEntry(key: string): Promise<ClinicEntry | undefined> {
  const k = key.trim().toLowerCase();
  const orgs = await listOrganizations();
  const org = orgs.find((o) => o.id.toLowerCase() === k) ?? orgs.find((o) => slugify(o.name) === k);
  if (!org) return undefined;
  const s = getClinicSettings(org.id);
  return { key: slugify(org.name) || org.id, orgId: org.id, name: s.name || org.name, phone: s.phone || org.phone, address: s.address };
}

export async function doctorEntry(key: string): Promise<DoctorEntry | undefined> {
  const k = key.trim().toLowerCase();
  for (const org of await listOrganizations()) {
    const list = await runInScope({ orgId: org.id }, () => listPractitioners());
    const p = [...list.filter((x) => x.id.toLowerCase() === k), ...list.filter((x) => doctorSlug(x.name) === k)].find((x) => isDoctorEntry(x.profession));
    if (p) return { key: doctorSlug(p.name) || p.id, practitionerId: p.id, name: withTitle(p.prefix, p.name), specialty: p.specialty, orgId: org.id, orgName: getClinicSettings(org.id).name || org.name, orgKey: slugify(org.name) };
  }
  return undefined;
}

const iconSet = (app: AppId) => [
  { src: `/apps/${app}.svg`, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
  { src: `/apps/${app}-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: `/apps/${app}-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: `/apps/${app}-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];

/** Manifest PWA osobny dla każdej aplikacji; z kluczem — z nazwą danej placówki albo danego lekarza. */
export async function manifestFor(app: AppId, opts: { o?: string; l?: string } = {}) {
  const def = APPS[app];
  let name = def.name;
  let short = def.short;
  let start = app === 'pacjent' ? '/?app=pacjent' : app === 'placowka' ? '/panel/?app=placowka' : '/panel/?app=lekarz';
  let id = start;
  if (app === 'placowka' && opts.o) {
    const c = await clinicEntry(opts.o);
    if (c) {
      name = `${c.name} — ${def.name}`;
      short = c.name.length <= 14 ? c.name : def.short;
      start = `/placowka/${c.key}`;
      id = start;
    }
  }
  if (app === 'lekarz' && opts.l) {
    const d = await doctorEntry(opts.l);
    if (d) {
      name = `${d.name} — ${def.name}`;
      start = `/lekarz/${d.key}`;
      id = start;
    }
  }
  return {
    id,
    name,
    short_name: short,
    description: def.description,
    lang: 'pl',
    dir: 'ltr',
    start_url: start,
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: def.background,
    theme_color: def.theme,
    categories: ['medical', 'health'],
    icons: iconSet(app),
    ...(app === 'lekarz'
      ? { shortcuts: [{ name: 'Moja kolejka', url: '/panel/?app=lekarz', icons: [{ src: `/apps/lekarz-192.png`, sizes: '192x192' }] }] }
      : app === 'placowka'
        ? { shortcuts: [{ name: 'Kalendarz', url: '/panel/kalendarz?app=placowka', icons: [{ src: `/apps/placowka-192.png`, sizes: '192x192' }] }] }
        : {}),
  };
}

/** Która aplikacja dla danego adresu strony (wstrzyknięcie manifestu, koloru i ikony do index.html). */
export function appForUrl(url: string): { app: AppId; o?: string; l?: string } {
  const u = new URL(url, 'http://x');
  const p = u.pathname;
  const m = /^\/(placowka|lekarz)\/([^/]+)/.exec(p);
  if (m) {
    let key = m[2];
    try {
      key = decodeURIComponent(key);
    } catch {
      // błędne kodowanie w adresie — klucz jak w adresie (manifest i tak zakoduje go ponownie)
    }
    return m[1] === 'placowka' ? { app: 'placowka', o: key } : { app: 'lekarz', l: key };
  }
  const q = u.searchParams.get('app');
  if (p.startsWith('/panel')) return { app: q === 'lekarz' ? 'lekarz' : 'placowka' };
  return { app: 'pacjent' };
}

/** „lek. Anna Nowicka” — tytuł tylko raz, także gdy jest już zapisany w nazwisku z katalogu. */
/**
 * Eternal Lekarz: lekarz i lekarz dentysta albo osoba bez wpisanego zawodu w katalogu (starsze katalogi).
 * Pielęgniarka, położna, fizjoterapeuta i inni pracują w Eternal Placówka.
 */
export function isDoctorEntry(profession?: string): boolean {
  return !profession || (PHYSICIAN_PROFESSIONS as string[]).includes(profession);
}

export function withTitle(prefix: string | undefined, name: string): string {
  const p = prefix?.trim();
  return (p && !name.trim().toLowerCase().startsWith(p.toLowerCase()) ? `${p} ${name}` : name).trim();
}

export function htmlForUrl(html: string, url: string): string {
  const { app, o, l } = appForUrl(url);
  const def = APPS[app];
  const qs = o ? `?o=${encodeURIComponent(o)}` : l ? `?l=${encodeURIComponent(l)}` : '';
  return html
    .replace(/<link rel="manifest" href="[^"]*"\s*\/?>/, `<link rel="manifest" href="/manifest/${app}.webmanifest${qs}" />`)
    .replace(/<meta name="theme-color" content="[^"]*"\s*\/?>/, `<meta name="theme-color" content="${def.theme}" />`)
    .replace(/<link rel="icon" href="[^"]*"([^>]*)>/, `<link rel="icon" href="/apps/${app}.svg"$1>\n    <link rel="apple-touch-icon" href="/apps/${app}-192.png" />\n    <meta name="apple-mobile-web-app-title" content="${def.short}" />`)
    .replace(/<title>[^<]*<\/title>/, `<title>${def.name}</title>`);
}

/** Administracja → „Aplikacje i wejścia”: linki i kody QR dla placówki, jej lekarzy i pacjentów. */
export async function entriesForOrg(orgId: string) {
  const base = config.publicUrl;
  const orgs = await listOrganizations();
  const org = orgs.find((o) => o.id === orgId);
  const qr = (url: string) => QRCode.toDataURL(url, { margin: 1, width: 220 });
  const clinicKey = org ? slugify(org.name) || org.id : orgId;
  const clinicUrl = `${base}/placowka/${clinicKey}`;
  const patientUrl = `${base}/?app=pacjent`;
  const doctors = (await runInScope({ orgId }, () => listPractitioners())).filter((d) => isDoctorEntry(d.profession));
  return {
    apps: APP_IDS.map((id) => ({ ...APPS[id], store: storeFor(APPS[id].mobileVariant) })),
    patient: { url: patientUrl, qr: await qr(patientUrl) },
    clinic: { key: clinicKey, name: org ? getClinicSettings(orgId).name || org.name : '', url: clinicUrl, qr: await qr(clinicUrl) },
    doctors: await Promise.all(
      doctors.map(async (d) => {
        const url = `${base}/lekarz/${doctorSlug(d.name) || d.id}`;
        return { practitionerId: d.id, name: withTitle(d.prefix, d.name), specialty: d.specialty, profession: d.profession, url, qr: await qr(url) };
      }),
    ),
    mobile: { iosStoreUrl: config.mobile.iosStoreUrl || undefined, androidStoreUrl: config.mobile.androidStoreUrl || undefined },
  };
}

/** Wpisy w sklepach dla danej aplikacji (Eternal Pacjent, Placówka, Lekarz) — puste do czasu publikacji. */
function storeFor(variant: 'patient' | 'clinic' | 'doctor'): { ios?: string; android?: string } {
  const s = variant === 'patient' ? { ios: config.mobile.iosStoreUrl, android: config.mobile.androidStoreUrl } : config.mobile.stores[variant];
  return { ios: s.ios || undefined, android: s.android || undefined };
}
