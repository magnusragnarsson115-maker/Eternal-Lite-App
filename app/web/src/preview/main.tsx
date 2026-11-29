import { useEffect, type ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { setFileSource } from '../lib/sourceImage';
import { renderApp } from '../root';
import { PreviewGuide } from './guide';
import { fileUrl, installShim, setPreviewPersona, type PreviewData } from './shim';
import { APP_DEFS, PREVIEW_APP, applyStaffMode, interceptAppLinks } from './single';
import { interceptFileLinks } from './viewer';

const ROUTE_KEY = 'eternal.preview.route';
let recorded: PreviewData | null = null;

// podgląd jednej aplikacji (Strona, Pacjent, Placówka, Lekarz) zaczyna od jej ekranu startowego
const START = PREVIEW_APP ? APP_DEFS[PREVIEW_APP].route : '/';

function savedRoute(): string {
  try {
    return sessionStorage.getItem(ROUTE_KEY) || START;
  } catch {
    return START;
  }
}

/** Pierwsze wczytanie podglądu jednej aplikacji: jej konto pokazowe i tryb panelu (dalej — jak użytkownik zostawił). */
function startSingleApp(): void {
  if (!PREVIEW_APP) return;
  const def = APP_DEFS[PREVIEW_APP];
  document.title = `${def.name.pl} — podgląd`;
  const flag = `eternal.preview.init.${PREVIEW_APP}`;
  let first = true;
  try {
    first = !sessionStorage.getItem(flag);
    sessionStorage.setItem(flag, '1');
  } catch {
    /* tryb prywatny — zawsze start od początku */
  }
  if (first) setPreviewPersona(def.persona);
  applyStaffMode();
  interceptAppLinks();
}

// strona podglądu nie ma własnego paska adresu — miejsce w aplikacji pamiętamy do odświeżenia strony
function RouteMemory() {
  const loc = useLocation();
  useEffect(() => {
    try {
      sessionStorage.setItem(ROUTE_KEY, `${loc.pathname}${loc.search}`);
    } catch {
      /* tryb prywatny */
    }
  }, [loc.pathname, loc.search]);
  return null;
}

function PreviewRouter({ children }: { children?: ReactNode }) {
  return (
    <MemoryRouter initialEntries={[savedRoute()]}>
      <RouteMemory />
      {children}
      {recorded && <PreviewGuide data={recorded} />}
    </MemoryRouter>
  );
}

async function start(): Promise<void> {
  const res = await fetch(new URL('preview-data.json', document.baseURI).href);
  const data = (await res.json()) as PreviewData;
  installShim(data);
  startSingleApp();
  recorded = data;
  setFileSource(fileUrl);
  interceptFileLinks();
  renderApp(PreviewRouter);
}

start().catch((err: unknown) => {
  const root = document.getElementById('root');
  if (root) root.textContent = `Nie udało się wczytać podglądu: ${(err as Error).message}`;
});
