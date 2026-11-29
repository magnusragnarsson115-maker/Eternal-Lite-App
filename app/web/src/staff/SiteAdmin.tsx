import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCopy, Download } from 'lucide-react';
import { useState } from 'react';
import { ApiError, get, put } from '../api';
import { errorMessage } from '../errors';
import { APP_ICON } from '../lib/appIcons';
import { useI18n } from '../i18n';
import { Badge, Button, Card, Empty, Notice, QueryError, SelectField, Skeleton, useToast } from '../ui';

/**
 * Administracja → „Aplikacje i wejścia” (trzy aplikacje: Pacjent, Placówka, Lekarz — linki i kody QR) oraz
 * „Strona: zapytania i newsletter” (operator strony projektu).
 */

interface AppDef {
  id: string;
  name: string;
  short: string;
  description: string;
  theme: string;
  bundleId: string;
  store: { ios?: string; android?: string };
}

interface Entries {
  apps: AppDef[];
  patient: { url: string; qr: string };
  clinic: { key: string; name: string; url: string; qr: string };
  doctors: { practitionerId: string; name: string; specialty?: string; url: string; qr: string }[];
}

function Copy({ text }: { text: string }) {
  const { t } = useI18n();
  const toast = useToast();
  return (
    <Button
      size="sm"
      variant="ghost"
      aria-label={t('Kopiuj')}
      icon={<ClipboardCopy size={14} />}
      onClick={() => {
        void navigator.clipboard?.writeText(text);
        toast(t('Skopiowano.'));
      }}
    />
  );
}

function EntryRow({ title, sub, url, qr }: { title: string; sub?: string; url: string; qr: string }) {
  return (
    <div className="row" style={{ alignItems: 'flex-start', gap: 14, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
      <img src={qr} alt="" width={110} height={110} style={{ borderRadius: 8, background: '#fff' }} />
      <div className="stack" style={{ gap: 4, minWidth: 0, flex: 1 }}>
        <strong>{title}</strong>
        {sub && <span className="small muted">{sub}</span>}
        <span className="row" style={{ gap: 4 }}>
          <a href={url} target="_blank" rel="noopener" style={{ wordBreak: 'break-all' }}>
            {url}
          </a>
          <Copy text={url} />
        </span>
      </div>
    </div>
  );
}

export function AppsEntriesTab() {
  const { t } = useI18n();
  const q = useQuery({ queryKey: ['admin-entries'], queryFn: () => get<Entries>('/api/admin/entries') });
  if (q.isLoading) return <Skeleton />;
  if (q.error) return <QueryError error={q.error} retry={() => q.refetch()} />;
  const d = q.data!;
  return (
    <div className="stack">
      <Notice title={t('Trzy osobne aplikacje, te same dane')}>
        {t('Pacjenci, placówka i lekarze mają osobne aplikacje (nazwa, ikona, menu, instalacja na telefonie i komputerze). Wszystkie działają na tym serwerze i tych samych kontach — zmiany widać od razu w każdej z nich, zgodnie z uprawnieniami.')}
      </Notice>
      <div className="grid-3">
        {d.apps.map((a) => (
          <Card key={a.id}>
            <div className="row" style={{ gap: 10 }}>
              <img src={APP_ICON[a.id as keyof typeof APP_ICON]} alt="" width={44} height={44} style={{ borderRadius: 10 }} />
              <strong>{a.name}</strong>
            </div>
            <p className="small">{t(a.description)}</p>
            <p className="small muted">
              {t('Aplikacja mobilna')}: <code>{a.bundleId}</code>
            </p>
            <p className="small">
              {a.store.android || a.store.ios ? (
                <>
                  {a.store.android && (
                    <a href={a.store.android} target="_blank" rel="noopener noreferrer">
                      Google Play
                    </a>
                  )}
                  {a.store.android && a.store.ios && ' · '}
                  {a.store.ios && (
                    <a href={a.store.ios} target="_blank" rel="noopener noreferrer">
                      App Store
                    </a>
                  )}
                </>
              ) : (
                <span className="muted">{t('jeszcze nie opublikowano — do tego czasu instalacja z przeglądarki (PWA).')}</span>
              )}
            </p>
          </Card>
        ))}
      </div>
      <Card title={t('Eternal Pacjent — link dla pacjentów')}>
        <EntryRow title="Eternal Pacjent" sub={t('Do plakatu w poczekalni, na stronę placówki i do SMS-a z zaproszeniem.')} url={d.patient.url} qr={d.patient.qr} />
      </Card>
      <Card title={t('Eternal Placówka — wejście tej placówki')}>
        <EntryRow title={d.clinic.name} sub={t('Aplikacja personelu z nazwą placówki — zainstaluj na komputerach rejestracji i telefonach personelu.')} url={d.clinic.url} qr={d.clinic.qr} />
      </Card>
      <Card title={t('Eternal Lekarz — wejście każdego lekarza')}>
        {d.doctors.length ? (
          d.doctors.map((doc) => <EntryRow key={doc.practitionerId} title={doc.name} sub={doc.specialty} url={doc.url} qr={doc.qr} />)
        ) : (
          <Empty title={t('Brak lekarzy w katalogu placówki')} />
        )}
      </Card>
    </div>
  );
}

interface Lead {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  phone?: string;
  organization?: string;
  role?: string;
  topic: string;
  message: string;
  newsletterRequested: boolean;
  status: string;
  note?: string;
}

const STATUS_LABEL: Record<string, string> = { nowe: 'Nowe', 'w-toku': 'W toku', zamkniete: 'Zamknięte' };

export function SiteAdminTab() {
  const { t, fmt } = useI18n();
  const toast = useToast();
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const leads = useQuery({ queryKey: ['site-leads', status], queryFn: () => get<{ items: Lead[] }>(`/api/admin/site/leads${status ? `?status=${status}` : ''}`), retry: false });
  const nl = useQuery({ queryKey: ['site-newsletter'], queryFn: () => get<{ counts: Record<string, number>; consentVersion: string; items: { id: string; email: string; status: string; source: string; createdAt: string }[] }>('/api/admin/site/newsletter'), retry: false });
  const upd = useMutation({
    mutationFn: (x: { id: string; status: string }) => put(`/api/admin/site/leads/${x.id}`, { status: x.status }),
    onSuccess: () => (toast(t('Zapisano.')), qc.invalidateQueries({ queryKey: ['site-leads'] })),
    onError: (e) => toast(errorMessage(e, t), 'error'),
  });
  if (leads.error instanceof ApiError && leads.error.status === 403) {
    return <Notice>{t('Zapytania ze strony i listę newslettera widzi administrator organizacji operatora strony (SITE_OPERATOR_ORG_ID).')}</Notice>;
  }
  return (
    <div className="stack">
      <Card title={t('Zapytania z formularza kontaktowego')}>
        <SelectField label={t('Pokaż')} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{t('Wszystkie')}</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {t(v)}
            </option>
          ))}
        </SelectField>
        {leads.isLoading ? (
          <Skeleton />
        ) : leads.error ? (
          <QueryError error={leads.error} />
        ) : !leads.data?.items.length ? (
          <Empty title={t('Brak zapytań')} />
        ) : (
          leads.data.items.map((l) => (
            <div key={l.id} className="stack" style={{ gap: 4, borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 10 }}>
              <div className="row-between">
                <strong>
                  {l.name} {l.organization ? `· ${l.organization}` : ''}
                </strong>
                <span className="small muted">{fmt.dateTime(l.createdAt)}</span>
              </div>
              <span className="small">
                <a href={`mailto:${l.email}`}>{l.email}</a>
                {l.phone ? ` · ${l.phone}` : ''}
                {l.role ? ` · ${l.role}` : ''} · <Badge kind="info">{l.topic}</Badge> {l.newsletterRequested && <Badge>{t('newsletter')}</Badge>}
              </span>
              <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{l.message}</p>
              <div className="row">
                {Object.entries(STATUS_LABEL).map(([k, v]) => (
                  <Button key={k} size="sm" variant={l.status === k ? 'primary' : 'secondary'} onClick={() => upd.mutate({ id: l.id, status: k })}>
                    {t(v)}
                  </Button>
                ))}
              </div>
            </div>
          ))
        )}
      </Card>
      <Card
        title={t('Newsletter')}
        action={
          <a className="btn sm secondary" href="/api/admin/site/newsletter.csv">
            <Download size={15} aria-hidden /> {t('Eksport CSV (potwierdzeni)')}
          </a>
        }
      >
        {nl.data && (
          <>
            <p className="small">
              {t('Potwierdzeni: {a} · oczekujący na potwierdzenie: {b} · wypisani: {c}', { a: nl.data.counts.potwierdzony ?? 0, b: nl.data.counts.oczekuje ?? 0, c: nl.data.counts.wypisany ?? 0 })} · {t('wersja zgody')}: {nl.data.consentVersion}
            </p>
            <p className="small muted">{t('Wysyłka z zewnętrznego narzędzia wymaga umowy powierzenia; w każdej wiadomości umieść link wypisu z eksportu.')}</p>
          </>
        )}
      </Card>
    </div>
  );
}
