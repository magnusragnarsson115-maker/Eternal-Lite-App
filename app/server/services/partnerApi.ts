import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { audit, type AuditActor } from '../audit.js';
import { config } from '../config.js';
import { getDb } from '../db.js';
import { bus, type DomainEvent, type DomainEventType } from '../events.js';
import type { ResourceType } from '@medplum/fhirtypes';
import { fhirSystem } from '../fhir/index.js';
import { badRequest, conflict, HttpError, newId, notFound, nowIso } from '../lib/util.js';
import { orgIdsOf } from '../tenancy.js';

/**
 * API dla partnerów (moduł D15): systemy zewnętrzne placówki (EDM, laboratorium, CRM, aplikacja partnera) czytają dane
 * placówki przez fasadę FHIR R4 z tokenem OAuth 2.0 (client credentials) i dostają webhooki o zmianach.
 *
 * - Klient API należy do jednej placówki; widzi wyłącznie zasoby tej placówki (bez sejfu pacjenta).
 * - Zakresy w stylu SMART Backend Services: system/<Typ>.read — tylko odczyt.
 * - Sekret klienta i tokeny przechowujemy jako skróty SHA-256; sekret pokazujemy raz.
 * - Webhook zawiera tylko typ zdarzenia i referencje (bez danych o zdrowiu); partner pobiera zasób tokenem
 *   (z wpisem w dzienniku). Podpis HMAC-SHA256, tylko HTTPS, adresy prywatne zablokowane (SSRF).
 */

export const PARTNER_SCOPES = [
  'system/Patient.read',
  'system/Appointment.read',
  'system/Slot.read',
  'system/Schedule.read',
  'system/DiagnosticReport.read',
  'system/Observation.read',
  'system/DocumentReference.read',
  'system/Condition.read',
  'system/MedicationStatement.read',
  'system/AllergyIntolerance.read',
  'system/Immunization.read',
  'system/Practitioner.read',
  'system/PractitionerRole.read',
  'system/HealthcareService.read',
  'system/Location.read',
  'system/Organization.read',
] as const;
export type PartnerScope = (typeof PARTNER_SCOPES)[number];

/** Zdarzenia dostępne w webhookach (podzbiór szyny zdarzeń, bez zdarzeń technicznych i wiadomości). */
export const WEBHOOK_EVENTS: DomainEventType[] = ['appointment.changed', 'report.changed', 'document.changed', 'observation.changed', 'patient.changed', 'consent.changed'];

export const TOKEN_TTL_SECONDS = 3600;
const RETRY_MINUTES = [1, 5, 30, 120, 720];

interface ClientRow {
  id: string;
  org_id: string;
  name: string;
  client_id: string;
  secret_hash: string;
  secret_hint: string;
  scopes: string;
  status: 'active' | 'revoked';
  contact: string | null;
  purpose: string | null;
  created_by: string | null;
  created_at: string;
  rotated_at: string | null;
  revoked_at: string | null;
  last_used_at: string | null;
}

interface WebhookRow {
  id: string;
  org_id: string;
  client_id: string;
  url: string;
  events: string;
  secret: string;
  status: 'active' | 'disabled';
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiClientView {
  id: string;
  name: string;
  clientId: string;
  secretHint: string;
  scopes: string[];
  status: 'active' | 'revoked';
  contact?: string;
  purpose?: string;
  createdAt: string;
  rotatedAt?: string;
  revokedAt?: string;
  lastUsedAt?: string;
  webhooks: WebhookView[];
}

export interface WebhookView {
  id: string;
  url: string;
  events: string[];
  status: 'active' | 'disabled';
  createdAt: string;
  deliveries: { id: string; event: string; status: string; attempts: number; lastStatus?: number; lastError?: string; createdAt: string; deliveredAt?: string }[];
}

export interface PartnerAuth {
  client: { id: string; orgId: string; name: string; clientId: string };
  scopes: string[];
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const token = (prefix: string, bytes = 32) => `${prefix}${randomBytes(bytes).toString('base64url')}`;

function toClientView(r: ClientRow): ApiClientView {
  const hooks = getDb().prepare('SELECT * FROM api_webhook WHERE client_id = ? ORDER BY created_at').all(r.id) as unknown as WebhookRow[];
  return {
    id: r.id,
    name: r.name,
    clientId: r.client_id,
    secretHint: r.secret_hint,
    scopes: JSON.parse(r.scopes) as string[],
    status: r.status,
    contact: r.contact ?? undefined,
    purpose: r.purpose ?? undefined,
    createdAt: r.created_at,
    rotatedAt: r.rotated_at ?? undefined,
    revokedAt: r.revoked_at ?? undefined,
    lastUsedAt: r.last_used_at ?? undefined,
    webhooks: hooks.map(toWebhookView),
  };
}

function toWebhookView(h: WebhookRow): WebhookView {
  const d = getDb().prepare('SELECT * FROM webhook_delivery WHERE webhook_id = ? ORDER BY created_at DESC LIMIT 10').all(h.id) as {
    id: string;
    event: string;
    status: string;
    attempts: number;
    last_status: number | null;
    last_error: string | null;
    created_at: string;
    delivered_at: string | null;
  }[];
  return {
    id: h.id,
    url: h.url,
    events: JSON.parse(h.events) as string[],
    status: h.status,
    createdAt: h.created_at,
    deliveries: d.map((x) => ({ id: x.id, event: x.event, status: x.status, attempts: x.attempts, lastStatus: x.last_status ?? undefined, lastError: x.last_error ?? undefined, createdAt: x.created_at, deliveredAt: x.delivered_at ?? undefined })),
  };
}

function clientRow(orgId: string, id: string): ClientRow {
  const r = getDb().prepare('SELECT * FROM api_client WHERE id = ? AND org_id = ?').get(id, orgId) as ClientRow | undefined;
  if (!r) throw notFound('api_client_not_found');
  return r;
}

function cleanScopes(scopes: string[]): string[] {
  const out = [...new Set(scopes)];
  if (!out.length) throw badRequest('scopes_required');
  if (out.some((s) => !(PARTNER_SCOPES as readonly string[]).includes(s))) throw badRequest('invalid_scope');
  return out;
}

// --- klienci API ---------------------------------------------------------------------------------------------------

export function listClients(orgId: string): ApiClientView[] {
  return (getDb().prepare('SELECT * FROM api_client WHERE org_id = ? ORDER BY status, created_at DESC').all(orgId) as unknown as ClientRow[]).map(toClientView);
}

/** Nowy klient; sekret zwracany jednorazowo. Administrator potwierdza podstawę prawną (umowa powierzenia lub inna). */
export function createClient(
  actor: AuditActor,
  orgId: string,
  input: { name: string; scopes: string[]; contact?: string; purpose: string; legalBasisConfirmed: boolean },
): { client: ApiClientView; clientSecret: string } {
  const name = input.name.trim();
  if (!name) throw badRequest('name_required');
  if (!input.purpose.trim()) throw badRequest('purpose_required');
  if (!input.legalBasisConfirmed) throw badRequest('legal_basis_required');
  const scopes = cleanScopes(input.scopes);
  const id = newId();
  const clientId = `etc_${randomBytes(12).toString('hex')}`;
  const secret = token('ets_');
  getDb()
    .prepare(
      `INSERT INTO api_client (id, org_id, name, client_id, secret_hash, secret_hint, scopes, status, contact, purpose, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`,
    )
    .run(id, orgId, name, clientId, sha(secret), secret.slice(-4), JSON.stringify(scopes), input.contact?.trim() || null, input.purpose.trim(), actor.userId ?? null, nowIso());
  audit(actor, { action: 'C', subtype: 'api-client-create', entityRef: `urn:eternal:api-client:${id}`, detail: { name, scopes, legalBasisConfirmed: true } });
  return { client: toClientView(clientRow(orgId, id)), clientSecret: secret };
}

export function updateClientScopes(actor: AuditActor, orgId: string, id: string, scopes: string[]): ApiClientView {
  const r = clientRow(orgId, id);
  if (r.status !== 'active') throw conflict('api_client_revoked');
  const clean = cleanScopes(scopes);
  getDb().prepare('UPDATE api_client SET scopes = ? WHERE id = ?').run(JSON.stringify(clean), id);
  // zmiana zakresu unieważnia wydane tokeny
  getDb().prepare('DELETE FROM api_token WHERE client_id = ?').run(id);
  audit(actor, { action: 'U', subtype: 'api-client-scopes', entityRef: `urn:eternal:api-client:${id}`, detail: { scopes: clean } });
  return toClientView(clientRow(orgId, id));
}

export function rotateSecret(actor: AuditActor, orgId: string, id: string): { client: ApiClientView; clientSecret: string } {
  const r = clientRow(orgId, id);
  if (r.status !== 'active') throw conflict('api_client_revoked');
  const secret = token('ets_');
  getDb().prepare('UPDATE api_client SET secret_hash = ?, secret_hint = ?, rotated_at = ? WHERE id = ?').run(sha(secret), secret.slice(-4), nowIso(), id);
  getDb().prepare('DELETE FROM api_token WHERE client_id = ?').run(id);
  audit(actor, { action: 'U', subtype: 'api-client-rotate', entityRef: `urn:eternal:api-client:${id}` });
  return { client: toClientView(clientRow(orgId, id)), clientSecret: secret };
}

export function revokeClient(actor: AuditActor, orgId: string, id: string): ApiClientView {
  clientRow(orgId, id);
  const now = nowIso();
  getDb().prepare("UPDATE api_client SET status = 'revoked', revoked_at = ? WHERE id = ?").run(now, id);
  getDb().prepare('DELETE FROM api_token WHERE client_id = ?').run(id);
  getDb().prepare("UPDATE api_webhook SET status = 'disabled', updated_at = ? WHERE client_id = ?").run(now, id);
  audit(actor, { action: 'U', subtype: 'api-client-revoke', entityRef: `urn:eternal:api-client:${id}` });
  return toClientView(clientRow(orgId, id));
}

// --- OAuth 2.0 client credentials (RFC 6749 §4.4) ----------------------------------------------------------------

export class OAuthError extends HttpError {
  constructor(
    status: number,
    readonly oauthError: 'invalid_request' | 'invalid_client' | 'invalid_scope' | 'unsupported_grant_type',
    message: string,
  ) {
    super(status, oauthError, message);
  }
}

function safeEqualHex(a: string, b: string): boolean {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && timingSafeEqual(x, y);
}

export function issueToken(input: { grantType?: string; clientId?: string; clientSecret?: string; scope?: string }, ip?: string): { access_token: string; token_type: 'Bearer'; expires_in: number; scope: string } {
  if (input.grantType !== 'client_credentials') throw new OAuthError(400, 'unsupported_grant_type', 'grant_type must be client_credentials');
  if (!input.clientId || !input.clientSecret) throw new OAuthError(401, 'invalid_client', 'client authentication failed');
  const r = getDb().prepare('SELECT * FROM api_client WHERE client_id = ?').get(input.clientId) as ClientRow | undefined;
  if (!r || r.status !== 'active' || !safeEqualHex(r.secret_hash, sha(input.clientSecret))) {
    audit({ display: `API: ${r?.name ?? 'nieznany klient'}`, roles: ['api'], ip }, { action: 'E', subtype: 'api-token', outcome: 'failure', detail: { clientId: input.clientId.slice(0, 40) } });
    throw new OAuthError(401, 'invalid_client', 'client authentication failed');
  }
  const allowed = JSON.parse(r.scopes) as string[];
  const requested = input.scope?.trim() ? input.scope.trim().split(/\s+/) : allowed;
  if (requested.some((s) => !allowed.includes(s))) throw new OAuthError(400, 'invalid_scope', 'scope not granted to client');
  const access = token('etp_');
  const now = Date.now();
  getDb().prepare('DELETE FROM api_token WHERE expires_at < ?').run(new Date(now).toISOString());
  getDb()
    .prepare('INSERT INTO api_token (token_hash, client_id, scopes, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(sha(access), r.id, JSON.stringify(requested), new Date(now + TOKEN_TTL_SECONDS * 1000).toISOString(), new Date(now).toISOString());
  audit({ display: `API: ${r.name}`, actorRef: `urn:eternal:api-client:${r.id}`, roles: ['api'], ip }, { action: 'E', subtype: 'api-token', detail: { scopes: requested.length } });
  return { access_token: access, token_type: 'Bearer', expires_in: TOKEN_TTL_SECONDS, scope: requested.join(' ') };
}

/** Token partnera z nagłówka Authorization: Bearer etp_… (sesje aplikacji mają inny format). */
export function partnerFromHeader(authorization?: string): PartnerAuth | undefined {
  const raw = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : undefined;
  if (!raw?.startsWith('etp_')) return undefined;
  const t = getDb().prepare('SELECT * FROM api_token WHERE token_hash = ?').get(sha(raw)) as { client_id: string; scopes: string; expires_at: string } | undefined;
  if (!t || t.expires_at < nowIso()) throw new HttpError(401, 'invalid_token', 'token expired or invalid');
  const c = getDb().prepare('SELECT * FROM api_client WHERE id = ?').get(t.client_id) as ClientRow | undefined;
  if (!c || c.status !== 'active') throw new HttpError(401, 'invalid_token', 'client revoked');
  getDb().prepare('UPDATE api_client SET last_used_at = ? WHERE id = ?').run(nowIso(), c.id);
  return { client: { id: c.id, orgId: c.org_id, name: c.name, clientId: c.client_id }, scopes: JSON.parse(t.scopes) as string[] };
}

export function partnerActor(p: PartnerAuth, ip?: string): AuditActor {
  return { display: `API: ${p.client.name}`, actorRef: `urn:eternal:api-client:${p.client.id}`, roles: ['api'], ip };
}

export function partnerCanRead(p: PartnerAuth, type: string): boolean {
  return p.scopes.includes(`system/${type}.read`);
}

// --- webhooki ------------------------------------------------------------------------------------------------------

function privateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return privateAddress(v.slice(7));
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('ff');
}

/** Lokalne adresy tylko poza produkcją (testy, instancja pokazowa na jednym komputerze). */
const allowLocal = () => !config.isProduction;

export async function assertWebhookUrl(url: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw badRequest('invalid_url');
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(local && allowLocal() && u.protocol === 'http:')) throw badRequest('https_required');
  if (u.username || u.password) throw badRequest('invalid_url');
  if (local && allowLocal()) return u;
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const addrs = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
  if (!addrs.length) throw badRequest('host_not_resolvable');
  if (addrs.some(privateAddress)) throw badRequest('private_address_blocked');
  return u;
}

export async function createWebhook(actor: AuditActor, orgId: string, clientId: string, input: { url: string; events: string[] }): Promise<{ webhook: WebhookView; secret: string }> {
  const c = clientRow(orgId, clientId);
  if (c.status !== 'active') throw conflict('api_client_revoked');
  await assertWebhookUrl(input.url);
  const events = [...new Set(input.events)];
  if (!events.length || events.some((e) => !(WEBHOOK_EVENTS as string[]).includes(e))) throw badRequest('invalid_event');
  const count = Number((getDb().prepare("SELECT COUNT(*) AS n FROM api_webhook WHERE client_id = ? AND status = 'active'").get(clientId) as { n: number }).n);
  if (count >= 5) throw conflict('too_many_webhooks');
  const id = newId();
  const secret = token('whs_', 24);
  const now = nowIso();
  getDb()
    .prepare("INSERT INTO api_webhook (id, org_id, client_id, url, events, secret, status, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)")
    .run(id, orgId, clientId, input.url, JSON.stringify(events), secret, actor.userId ?? null, now, now);
  audit(actor, { action: 'C', subtype: 'api-webhook-create', entityRef: `urn:eternal:api-webhook:${id}`, detail: { client: clientId, host: new URL(input.url).host, events } });
  const row = getDb().prepare('SELECT * FROM api_webhook WHERE id = ?').get(id) as unknown as WebhookRow;
  return { webhook: toWebhookView(row), secret };
}

export function deleteWebhook(actor: AuditActor, orgId: string, id: string): void {
  const r = getDb().prepare('SELECT * FROM api_webhook WHERE id = ? AND org_id = ?').get(id, orgId) as WebhookRow | undefined;
  if (!r) throw notFound('webhook_not_found');
  getDb().prepare('DELETE FROM api_webhook WHERE id = ?').run(id);
  audit(actor, { action: 'D', subtype: 'api-webhook-delete', entityRef: `urn:eternal:api-webhook:${id}` });
}

function enqueue(h: WebhookRow, event: string, payload: Record<string, unknown>): string {
  const id = newId();
  const body = { id, event, occurredAt: nowIso(), ...payload };
  getDb()
    .prepare("INSERT INTO webhook_delivery (id, webhook_id, event, payload, status, attempts, next_attempt_at, created_at) VALUES (?, ?, ?, ?, 'pending', 0, ?, ?)")
    .run(id, h.id, event, JSON.stringify(body), nowIso(), nowIso());
  return id;
}

/** Zdarzenie testowe „ping” — sprawdzenie adresu i podpisu po stronie partnera. */
export function pingWebhook(actor: AuditActor, orgId: string, id: string): string {
  const h = getDb().prepare('SELECT * FROM api_webhook WHERE id = ? AND org_id = ?').get(id, orgId) as WebhookRow | undefined;
  if (!h) throw notFound('webhook_not_found');
  audit(actor, { action: 'E', subtype: 'api-webhook-ping', entityRef: `urn:eternal:api-webhook:${id}` });
  return enqueue(h, 'ping', {});
}

/**
 * Szyna zdarzeń → kolejka doręczeń: tylko referencje, tylko webhooki placówki, której dotyczy zdarzenie. Zdarzenie
 * pacjenta zarejestrowanego w kilku placówkach niesie kilka organizacji — wtedy sprawdzamy, do której placówki należy
 * zasób, żeby partner jednej placówki nie dowiadywał się o zdarzeniach w innej.
 */
export async function onDomainEvent(e: DomainEvent): Promise<void> {
  if (!(WEBHOOK_EVENTS as string[]).includes(e.type) || !e.orgIds?.length) return;
  const hooks = getDb()
    .prepare(
      `SELECT h.* FROM api_webhook h JOIN api_client c ON c.id = h.client_id
       WHERE h.status = 'active' AND c.status = 'active' AND h.org_id IN (${e.orgIds.map(() => '?').join(',')})`,
    )
    .all(...e.orgIds) as unknown as WebhookRow[];
  if (!hooks.length) return;
  let resourceOrgs: string[] | undefined;
  if (e.orgIds.length > 1) {
    const [type, id] = (e.resourceRef ?? '').split('/');
    const r = type && id ? await fhirSystem().readOptional(type as ResourceType, id).catch(() => undefined) : undefined;
    resourceOrgs = r ? orgIdsOf(r) : [];
  }
  for (const h of hooks) {
    if (resourceOrgs && !resourceOrgs.includes(h.org_id)) continue;
    if (!(JSON.parse(h.events) as string[]).includes(e.type)) continue;
    const scopes = JSON.parse((getDb().prepare('SELECT scopes FROM api_client WHERE id = ?').get(h.client_id) as { scopes: string }).scopes) as string[];
    const type = e.resourceRef?.split('/')[0];
    // partner dostaje informację tylko o zasobach, które może odczytać
    if (type && !scopes.includes(`system/${type}.read`)) continue;
    enqueue(h, e.type, { resource: e.resourceRef ? { reference: e.resourceRef } : undefined, patient: e.patientRef && scopes.includes('system/Patient.read') ? { reference: e.patientRef } : undefined });
  }
}

export function signPayload(secret: string, timestamp: string, body: string): string {
  return `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
}

/** Wysyłka kolejki (co 30 s): POST z podpisem, bez przekierowań, limit 10 s, ponowienia 1 min → 12 h, potem „failed”. */
export async function runWebhookDeliveries(now = new Date(), fetchImpl: typeof fetch = fetch): Promise<number> {
  const due = getDb()
    .prepare("SELECT d.*, h.url, h.secret, h.status AS hook_status FROM webhook_delivery d JOIN api_webhook h ON h.id = d.webhook_id WHERE d.status = 'pending' AND d.next_attempt_at <= ? ORDER BY d.created_at LIMIT 50")
    .all(now.toISOString()) as { id: string; event: string; payload: string; attempts: number; url: string; secret: string; hook_status: string }[];
  let ok = 0;
  for (const d of due) {
    if (d.hook_status !== 'active') {
      getDb().prepare("UPDATE webhook_delivery SET status = 'cancelled' WHERE id = ?").run(d.id);
      continue;
    }
    const ts = String(Math.floor(now.getTime() / 1000));
    let status: number | undefined;
    let error: string | undefined;
    try {
      await assertWebhookUrl(d.url);
      const res = await fetchImpl(d.url, {
        method: 'POST',
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Eternal-Webhooks/1.0',
          'X-Eternal-Event': d.event,
          'X-Eternal-Delivery': d.id,
          'X-Eternal-Timestamp': ts,
          'X-Eternal-Signature': signPayload(d.secret, ts, d.payload),
        },
        body: d.payload,
      });
      status = res.status;
      if (res.status < 200 || res.status >= 300) error = `HTTP ${res.status}`;
    } catch (e) {
      error = (e as Error).message.slice(0, 200);
    }
    const attempts = d.attempts + 1;
    if (!error) {
      getDb().prepare("UPDATE webhook_delivery SET status = 'delivered', attempts = ?, last_status = ?, last_error = NULL, delivered_at = ? WHERE id = ?").run(attempts, status ?? null, now.toISOString(), d.id);
      ok++;
    } else if (attempts > RETRY_MINUTES.length) {
      getDb().prepare("UPDATE webhook_delivery SET status = 'failed', attempts = ?, last_status = ?, last_error = ? WHERE id = ?").run(attempts, status ?? null, error, d.id);
    } else {
      const next = new Date(now.getTime() + RETRY_MINUTES[attempts - 1] * 60_000).toISOString();
      getDb().prepare('UPDATE webhook_delivery SET attempts = ?, last_status = ?, last_error = ?, next_attempt_at = ? WHERE id = ?').run(attempts, status ?? null, error, next, d.id);
    }
  }
  return ok;
}

let unsubscribe: (() => void) | undefined;
export function startWebhookListener(): () => void {
  unsubscribe?.();
  // kolejka webhooków nie może zatrzymać zdarzeń domenowych
  unsubscribe = bus.subscribe((e) => void onDomainEvent(e).catch(() => undefined));
  return () => unsubscribe?.();
}
