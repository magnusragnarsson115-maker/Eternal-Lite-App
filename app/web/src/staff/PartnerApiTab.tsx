import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCopy, KeyRound, Plus, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { del, get, post } from '../api';
import { errorMessage } from '../errors';
import { useI18n } from '../i18n';
import { Badge, Button, Card, Checkbox, Empty, Modal, Notice, QueryError, Skeleton, TextField, useConfirm, useToast } from '../ui';

/**
 * Administracja → „API dla partnerów” (D15): klienci OAuth 2.0 (client credentials) z zakresami system/<Typ>.read,
 * sekrety pokazywane raz, webhooki z podpisem HMAC i dziennikiem doręczeń.
 */

interface Webhook {
  id: string;
  url: string;
  events: string[];
  status: 'active' | 'disabled';
  deliveries: { id: string; event: string; status: string; attempts: number; lastStatus?: number; lastError?: string; createdAt: string }[];
}

interface ApiClient {
  id: string;
  name: string;
  clientId: string;
  secretHint: string;
  scopes: string[];
  status: 'active' | 'revoked';
  contact?: string;
  purpose?: string;
  createdAt: string;
  lastUsedAt?: string;
  webhooks: Webhook[];
}

interface ListResp {
  items: ApiClient[];
  scopes: string[];
  events: string[];
  tokenUrl: string;
  fhirBase: string;
  tokenTtlSeconds: number;
}

const EVENT_LABEL: Record<string, string> = {
  'appointment.changed': 'Wizyty (utworzenie, zmiana, odwołanie)',
  'report.changed': 'Wyniki badań',
  'document.changed': 'Dokumenty',
  'observation.changed': 'Pomiary i obserwacje',
  'patient.changed': 'Dane pacjenta',
  'consent.changed': 'Zgody',
};

function Copy({ text }: { text: string }) {
  const { t } = useI18n();
  return <Button size="sm" variant="ghost" aria-label={t('Kopiuj')} icon={<ClipboardCopy size={14} />} onClick={() => void navigator.clipboard?.writeText(text)} />;
}

export function PartnerApiTab() {
  const { t } = useI18n();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['api-clients'], queryFn: () => get<ListResp>('/api/admin/api-clients') });
  const [form, setForm] = useState({ name: '', purpose: '', contact: '', scopes: ['system/Patient.read', 'system/Appointment.read'] as string[], legal: false });
  const [secret, setSecret] = useState<{ title: string; clientId?: string; secret: string; kind: 'client' | 'webhook' } | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['api-clients'] });
  const create = useMutation({
    mutationFn: () => post<{ client: ApiClient; clientSecret: string }>('/api/admin/api-clients', { name: form.name, purpose: form.purpose, contact: form.contact || undefined, scopes: form.scopes, legalBasisConfirmed: form.legal }),
    onSuccess: (r) => (setSecret({ title: r.client.name, clientId: r.client.clientId, secret: r.clientSecret, kind: 'client' }), setForm({ ...form, name: '', purpose: '', contact: '', legal: false }), refresh()),
    onError: (e) => toast(errorMessage(e, t), 'error'),
  });
  if (q.isLoading) return <Skeleton />;
  if (q.error) return <QueryError error={q.error} retry={() => q.refetch()} />;
  const d = q.data!;
  return (
    <div className="stack">
      <Notice title={t('Jak to działa')}>
        <p>
          {t('Systemy partnerów (EDM, laboratorium, CRM, aplikacja partnera) pobierają token OAuth 2.0 (client credentials) i czytają dane tej placówki przez FHIR R4 — tylko do odczytu, tylko typy z zakresu klienta, bez dokumentów z sejfu pacjenta. Każdy odczyt trafia do dziennika zdarzeń jako „API: nazwa klienta”.')}
        </p>
        <p className="small">
          FHIR: <code>{d.fhirBase}</code> · {t('Token')}: <code>{d.tokenUrl}</code> · {t('ważność tokenu: {n} min', { n: Math.round(d.tokenTtlSeconds / 60) })}
        </p>
      </Notice>
      <Notice kind="warn">{t('Przed utworzeniem klienta zawrzyj z partnerem umowę powierzenia przetwarzania danych (RODO art. 28) albo ustal inną podstawę prawną i nadaj najwęższy potrzebny zakres.')}</Notice>
      <Card title={t('Nowy klient API')}>
        <div className="stack">
          <TextField label={t('Nazwa (widoczna w dzienniku)')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label={t('Cel przetwarzania')} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} />
          <TextField label={t('Kontakt techniczny partnera')} value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
          <fieldset className="stack-sm" style={{ border: 0, padding: 0 }}>
            <legend className="small">{t('Zakres (tylko odczyt)')}</legend>
            <div className="grid-2">
              {d.scopes.map((s) => (
                <Checkbox key={s} label={<code>{s}</code>} checked={form.scopes.includes(s)} onChange={(e) => setForm({ ...form, scopes: e.target.checked ? [...form.scopes, s] : form.scopes.filter((x) => x !== s) })} />
              ))}
            </div>
          </fieldset>
          <Checkbox label={t('Potwierdzam: z partnerem jest zawarta umowa powierzenia lub inna podstawa prawna przekazania danych.')} checked={form.legal} onChange={(e) => setForm({ ...form, legal: e.target.checked })} />
          <div>
            <Button icon={<Plus size={16} />} disabled={!form.name.trim() || !form.purpose.trim() || !form.scopes.length || !form.legal} loading={create.isPending} onClick={() => create.mutate()}>
              {t('Utwórz klienta')}
            </Button>
          </div>
        </div>
      </Card>
      {!d.items.length ? (
        <Empty icon={<KeyRound size={28} />} title={t('Brak klientów API')} />
      ) : (
        d.items.map((c) => <ClientCard key={c.id} c={c} events={d.events} onSecret={setSecret} onChanged={refresh} />)
      )}
      {secret && (
        <Modal open onClose={() => setSecret(null)} title={secret.kind === 'client' ? t('Dane logowania klienta: {n}', { n: secret.title }) : t('Sekret podpisu webhooka')}>
          <div className="stack">
            <Notice kind="warn">{t('Sekret widzisz tylko teraz. Przekaż go partnerowi bezpiecznym kanałem; nie wysyłaj go e-mailem razem z identyfikatorem.')}</Notice>
            {secret.clientId && (
              <p>
                client_id: <code>{secret.clientId}</code> <Copy text={secret.clientId} />
              </p>
            )}
            <p style={{ wordBreak: 'break-all' }}>
              {secret.kind === 'client' ? 'client_secret' : t('sekret')}: <code>{secret.secret}</code> <Copy text={secret.secret} />
            </p>
            {secret.kind === 'client' && (
              <pre className="small" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{`curl -s -u "${secret.clientId}:<client_secret>" -d grant_type=client_credentials ${d.tokenUrl}\ncurl -s -H "Authorization: Bearer <access_token>" ${d.fhirBase}/Patient?_count=10`}</pre>
            )}
            {secret.kind === 'webhook' && <p className="small muted">{t('Podpis: nagłówek X-Eternal-Signature = sha256=HMAC-SHA256(sekret, X-Eternal-Timestamp + "." + treść).')}</p>}
          </div>
        </Modal>
      )}
    </div>
  );
}

function ClientCard({ c, events, onSecret, onChanged }: { c: ApiClient; events: string[]; onSecret: (s: { title: string; clientId?: string; secret: string; kind: 'client' | 'webhook' }) => void; onChanged: () => void }) {
  const { t, fmt } = useI18n();
  const toast = useToast();
  const { confirm, dialog } = useConfirm();
  const [hook, setHook] = useState({ url: '', events: ['appointment.changed'] as string[] });
  const rotate = useMutation({
    mutationFn: () => post<{ client: ApiClient; clientSecret: string }>(`/api/admin/api-clients/${c.id}/rotate`),
    onSuccess: (r) => (onSecret({ title: r.client.name, clientId: r.client.clientId, secret: r.clientSecret, kind: 'client' }), onChanged()),
    onError: (e) => toast(errorMessage(e, t), 'error'),
  });
  const revoke = useMutation({ mutationFn: () => post(`/api/admin/api-clients/${c.id}/revoke`), onSuccess: () => (toast(t('Dostęp cofnięty.')), onChanged()), onError: (e) => toast(errorMessage(e, t), 'error') });
  const addHook = useMutation({
    mutationFn: () => post<{ secret: string }>(`/api/admin/api-clients/${c.id}/webhooks`, hook),
    onSuccess: (r) => (onSecret({ title: c.name, secret: r.secret, kind: 'webhook' }), setHook({ url: '', events: ['appointment.changed'] }), onChanged()),
    onError: (e) => toast(errorMessage(e, t), 'error'),
  });
  const ping = useMutation({ mutationFn: (id: string) => post(`/api/admin/api-webhooks/${id}/ping`), onSuccess: () => (toast(t('Zdarzenie testowe w kolejce — wysyłka w ciągu 30 s.')), onChanged()) });
  const removeHook = useMutation({ mutationFn: (id: string) => del(`/api/admin/api-webhooks/${id}`), onSuccess: onChanged });
  const active = c.status === 'active';
  return (
    <Card title={<span>{c.name} <Badge kind={active ? 'ok' : undefined}>{active ? t('aktywny') : t('cofnięty')}</Badge></span>} action={<span className="small muted">{c.lastUsedAt ? t('ostatnio: {d}', { d: fmt.dateTime(c.lastUsedAt) }) : t('jeszcze nieużywany')}</span>}>
      {dialog}
      <p className="small">
        client_id: <code>{c.clientId}</code> · {t('sekret kończy się na')} <code>…{c.secretHint}</code>
        {c.purpose ? ` · ${t('cel')}: ${c.purpose}` : ''}
        {c.contact ? ` · ${c.contact}` : ''}
      </p>
      <p className="small">
        {c.scopes.map((s) => (
          <Badge key={s} kind="info">
            {s}
          </Badge>
        ))}
      </p>
      {active && (
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <Button size="sm" variant="secondary" loading={rotate.isPending} onClick={async () => (await confirm({ title: t('Wygenerować nowy sekret?'), body: t('Dotychczasowy sekret i wydane tokeny przestaną działać.'), confirmLabel: t('Nowy sekret') })) && rotate.mutate()}>
            {t('Nowy sekret')}
          </Button>
          <Button size="sm" variant="ghost" loading={revoke.isPending} onClick={async () => (await confirm({ title: t('Cofnąć dostęp klienta „{n}”?', { n: c.name }), body: t('Tokeny przestaną działać od razu, webhooki zostaną wyłączone.'), confirmLabel: t('Cofnij dostęp') })) && revoke.mutate()}>
            {t('Cofnij dostęp')}
          </Button>
        </div>
      )}
      <h4 className="small" style={{ margin: '12px 0 4px' }}>{t('Webhooki')}</h4>
      {c.webhooks.map((h) => (
        <div key={h.id} className="stack-sm" style={{ borderTop: '1px solid var(--line)', paddingTop: 8 }}>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <code style={{ wordBreak: 'break-all' }}>{h.url}</code>
            <Badge kind={h.status === 'active' ? 'ok' : undefined}>{h.status === 'active' ? t('aktywny') : t('wyłączony')}</Badge>
            {h.status === 'active' && (
              <Button size="sm" variant="ghost" icon={<Send size={14} />} onClick={() => ping.mutate(h.id)}>
                {t('Test')}
              </Button>
            )}
            <Button size="sm" variant="ghost" aria-label={t('Usuń')} icon={<Trash2 size={14} />} onClick={() => removeHook.mutate(h.id)} />
          </div>
          <p className="small muted">{h.events.map((e) => t(EVENT_LABEL[e] ?? e)).join(', ')}</p>
          {h.deliveries.length > 0 && (
            <ul className="small">
              {h.deliveries.slice(0, 5).map((x) => (
                <li key={x.id}>
                  {fmt.dateTime(x.createdAt)} · {x.event} · {x.status === 'delivered' ? t('doręczono') : x.status === 'failed' ? t('nie doręczono') : t('w kolejce')}
                  {x.lastStatus ? ` (HTTP ${x.lastStatus})` : ''}
                  {x.lastError && x.status !== 'delivered' ? ` — ${x.lastError}` : ''}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      {active && (
        <div className="stack-sm" style={{ marginTop: 8 }}>
          <TextField label={t('Adres webhooka (HTTPS)')} placeholder="https://partner.example/eternal/webhook" value={hook.url} onChange={(e) => setHook({ ...hook, url: e.target.value })} />
          <div className="grid-2">
            {events.map((e) => (
              <Checkbox key={e} label={t(EVENT_LABEL[e] ?? e)} checked={hook.events.includes(e)} onChange={(ev) => setHook({ ...hook, events: ev.target.checked ? [...hook.events, e] : hook.events.filter((x) => x !== e) })} />
            ))}
          </div>
          <p className="small muted">{t('Webhook zawiera tylko rodzaj zdarzenia i odnośniki do zasobów — bez danych o zdrowiu. Partner pobiera zasób tokenem (z wpisem w dzienniku).')}</p>
          <div>
            <Button size="sm" variant="secondary" icon={<Plus size={16} />} disabled={!hook.url || !hook.events.length} loading={addHook.isPending} onClick={() => addHook.mutate()}>
              {t('Dodaj webhook')}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
