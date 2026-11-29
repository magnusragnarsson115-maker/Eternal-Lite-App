import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Trzy osobne aplikacje na jednym serwerze: Eternal Pacjent, Eternal Placówka, Eternal Lekarz (server/services/entries.ts).
 * Panel personelu działa jako Placówka albo Lekarz — wybór z adresu startowego aplikacji (?app=lekarz, /lekarz/<klucz>)
 * zapamiętany w sessionStorage okna (każda zainstalowana aplikacja ma własne okno).
 */

export type StaffApp = 'lekarz' | 'placowka';
export type AppId = 'pacjent' | StaffApp;

export const APP_META: Record<AppId, { name: string; short: string; theme: string }> = {
  pacjent: { name: 'Eternal Pacjent', short: 'Pacjent', theme: '#6b46c1' },
  placowka: { name: 'Eternal Placówka', short: 'Placówka', theme: '#0e6f78' },
  lekarz: { name: 'Eternal Lekarz', short: 'Lekarz', theme: '#1e3a6e' },
};

const KEY = 'eternal.app';
const ENTRY = 'eternal.entry';

function store(k: string, v?: string): void {
  try {
    if (v) sessionStorage.setItem(k, v);
    else sessionStorage.removeItem(k);
  } catch {
    /* tryb prywatny / podgląd — tryb tylko na czas strony */
  }
}

function read(k: string): string | null {
  try {
    return sessionStorage.getItem(k);
  } catch {
    return null;
  }
}

/** Jawnie wybrana aplikacja personelu (z adresu startowego albo wejścia placówki/lekarza). */
export function explicitStaffApp(): StaffApp | undefined {
  const v = read(KEY);
  return v === 'lekarz' || v === 'placowka' ? v : undefined;
}

export function staffApp(): StaffApp {
  return explicitStaffApp() ?? 'placowka';
}

export function entryKey(): string | undefined {
  return read(ENTRY) ?? undefined;
}

export function setStaffApp(app: StaffApp, key?: string): void {
  store(KEY, app);
  if (key !== undefined) store(ENTRY, key || undefined);
  applyAppHead(app, key);
}

/** Manifest, kolor i nazwa w nagłówku strony — przeglądarka instaluje aplikację, której adres jest otwarty. */
export function applyAppHead(app: AppId, key?: string): void {
  if (typeof document === 'undefined') return;
  const meta = APP_META[app];
  const q = key ? (app === 'lekarz' ? `?l=${encodeURIComponent(key)}` : app === 'placowka' ? `?o=${encodeURIComponent(key)}` : '') : '';
  const set = (sel: string, attr: string, value: string, create?: () => HTMLElement) => {
    let el = document.head.querySelector(sel) as HTMLElement | null;
    if (!el && create) {
      el = create();
      document.head.appendChild(el);
    }
    el?.setAttribute(attr, value);
  };
  set('link[rel="manifest"]', 'href', `/manifest/${app}.webmanifest${q}`);
  set('meta[name="theme-color"]', 'content', meta.theme);
  set('link[rel="apple-touch-icon"]', 'href', `/apps/${app}-192.png`, () => Object.assign(document.createElement('link'), { rel: 'apple-touch-icon' }));
  document.title = meta.name;
}

/** Odczyt ?app= i klucza wejścia przy każdej zmianie adresu; zwraca bieżącą aplikację personelu. */
export function useStaffApp(): StaffApp {
  const { search } = useLocation();
  const [app, setApp] = useState<StaffApp>(staffApp());
  useEffect(() => {
    const p = new URLSearchParams(search);
    const q = p.get('app');
    if (q === 'lekarz' || q === 'placowka') setStaffApp(q, p.get('l') ?? p.get('o') ?? entryKey());
    else applyAppHead(staffApp(), entryKey());
    setApp(staffApp());
  }, [search]);
  return app;
}
