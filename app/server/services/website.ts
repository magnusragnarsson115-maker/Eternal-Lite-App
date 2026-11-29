import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { audit, type AuditActor } from '../audit.js';
import type { AppUser } from '../auth/users.js';
import { config } from '../config.js';
import {
  AVG_SUBSCRIPTION,
  COMPETITOR_PRICES,
  CONTACT_NOTICE,
  CONTACT_TOPICS,
  COST_STAGES,
  ECONOMICS_NOTES,
  fill,
  GUIDE,
  LEGAL_DOCS,
  LEGAL_DRAFT_NOTE,
  NEWSLETTER_CONSENT,
  PLANS,
  PRICING_EXTRAS,
  PRICING_NOTE,
  renderLegal,
  SITE_CONTENT_VERSION,
  siteCompany,
  UNIT_COSTS,
} from '../content/website.js';
import { getDb } from '../db.js';
import { RateLimiter } from '../lib/ratelimit.js';
import { badRequest, HttpError, newId, notFound, nowIso } from '../lib/util.js';
import { getSetting, setSetting } from '../settings.js';
import { defaultOrgId } from '../tenancy.js';
import { enqueue } from './notifications.js';
import { staffOrgId } from './orgs.js';

/**
 * Strona projektu: treści publiczne, formularz kontaktowy i newsletter z podwójnym potwierdzeniem.
 *
 * - Newsletter: zgoda dobrowolna, osobna, niezaznaczona domyślnie; zapis staje się aktywny dopiero po kliknięciu linku
 *   z e-maila (token jednorazowy, ważny 7 dni, w bazie tylko skrót). Dowód zgody: treść i wersja, data, skrót IP.
 *   Wypisanie jednym kliknięciem — link podpisany HMAC w każdej wiadomości.
 * - Odpowiedzi nie zdradzają, czy adres jest już zapisany (ta sama odpowiedź dla każdego adresu).
 * - Formularz kontaktowy: bez danych o zdrowiu (informacja przy formularzu); powiadomienie dla zespołu bez treści
 *   wiadomości — szczegóły w panelu administratora.
 */

export const CONFIRM_TTL_DAYS = 7;
const formLimiter = new RateLimiter(10, 60 * 60_000);
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

function siteSecret(): string {
  let s = getSetting<string>('site-secret');
  if (!s) {
    s = randomBytes(32).toString('hex');
    setSetting('site-secret', s);
  }
  return s;
}

const hmac = (purpose: string, value: string) => createHmac('sha256', siteSecret()).update(`${purpose}:${value}`).digest('hex');
const sha = (v: string) => createHash('sha256').update(v).digest('hex');
export const ipHash = (ip?: string) => (ip ? hmac('ip', ip).slice(0, 32) : null);

function siteUrl(path: string): string {
  return `${config.publicUrl}${path}`;
}

// --- treści ----------------------------------------------------------------------------------------------------------

export function publicSite() {
  const co = siteCompany();
  const stages = COST_STAGES.map((s) => {
    const total = Math.round(s.costs.reduce((a, x) => a + x.value, 0) * 100) / 100;
    return { ...s, total, perUser: Math.round((total / s.activeUsers) * 100) / 100, revenueAtAvg: s.clinics * AVG_SUBSCRIPTION };
  });
  return {
    version: SITE_CONTENT_VERSION,
    demoMode: config.demoMode,
    company: { name: co.name, address: co.address, nip: co.nip, krs: co.krs, email: co.email, phone: co.phone, dpoEmail: co.dpoEmail, draft: co.draft },
    pricing: { plans: PLANS, note: PRICING_NOTE, extras: PRICING_EXTRAS },
    economics: config.site.showEconomics ? { stages, unitCosts: UNIT_COSTS, competitors: COMPETITOR_PRICES, notes: ECONOMICS_NOTES, avgSubscription: AVG_SUBSCRIPTION } : null,
    legal: LEGAL_DOCS.map((d) => ({ id: d.id, version: d.version, effective: d.effective, title: d.title })),
    legalDraftNote: LEGAL_DRAFT_NOTE,
    consents: {
      newsletter: { ...NEWSLETTER_CONSENT, text: { pl: fill(NEWSLETTER_CONSENT.text.pl, co), en: fill(NEWSLETTER_CONSENT.text.en, co) } },
      contact: { ...CONTACT_NOTICE, text: { pl: fill(CONTACT_NOTICE.text.pl, co), en: fill(CONTACT_NOTICE.text.en, co) } },
    },
    topics: CONTACT_TOPICS,
    guide: GUIDE,
    newsletterEnabled: config.site.newsletter,
  };
}

export function legalDoc(id: string) {
  const d = LEGAL_DOCS.find((x) => x.id === id);
  if (!d) throw notFound('document_not_found');
  return { ...renderLegal(d, siteCompany()), draftNote: LEGAL_DRAFT_NOTE, company: siteCompany().draft ? 'draft' : 'complete' };
}

// --- formularz kontaktowy ----------------------------------------------------------------------------------------------

export interface ContactInput {
  name: string;
  email: string;
  phone?: string;
  organization?: string;
  role?: string;
  topic: string;
  message: string;
  newsletter?: boolean;
  newsletterConsentVersion?: string;
  locale?: 'pl' | 'en';
  /** pułapka na roboty (pole ukryte) — wypełnione = zgłoszenie ignorowane bez błędu */
  website?: string;
}

export function submitContact(input: ContactInput, ip?: string): { ok: true } {
  formLimiter.check(`contact:${ip ?? 'unknown'}`);
  if (input.website) return { ok: true };
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) throw badRequest('invalid_email');
  if (!input.name.trim()) throw badRequest('name_required');
  if (input.message.trim().length < 5) throw badRequest('message_required');
  if (!CONTACT_TOPICS.some((t) => t.id === input.topic)) throw badRequest('invalid_topic');
  const id = newId();
  getDb()
    .prepare(
      `INSERT INTO site_lead (id, created_at, name, email, phone, organization, role, topic, message, notice_version, newsletter_requested, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, nowIso(), input.name.trim(), email, input.phone?.trim() || null, input.organization?.trim() || null, input.role?.trim() || null, input.topic, input.message.trim(), CONTACT_NOTICE.version, input.newsletter ? 1 : 0, ipHash(ip));
  audit({ display: 'Strona: formularz kontaktowy', ip }, { action: 'C', subtype: 'site-lead', entityRef: `urn:eternal:site-lead:${id}`, detail: { topic: input.topic } });
  if (input.newsletter) subscribeNewsletter({ email, consent: true, consentVersion: input.newsletterConsentVersion, source: 'kontakt', locale: input.locale }, ip, { skipLimit: true });
  const to = config.site.contactEmail;
  if (to) {
    const topic = CONTACT_TOPICS.find((t) => t.id === input.topic)?.label.pl ?? input.topic;
    enqueue({
      channel: 'email',
      recipient: to,
      subject: `Eternal — nowe zapytanie ze strony (${topic})`,
      body: `Nowe zapytanie ze strony projektu.\nTemat: ${topic}\nOrganizacja: ${input.organization?.trim() || '—'}\n\nTreść i dane kontaktowe: ${siteUrl('/panel/admin?tab=site')}`,
      dedupeKey: `site-lead:${id}`,
    });
  }
  return { ok: true };
}

// --- newsletter ------------------------------------------------------------------------------------------------------------

interface SubscriberRow {
  id: string;
  email: string;
  status: 'oczekuje' | 'potwierdzony' | 'wypisany';
  consent_version: string;
  consent_text: string;
  source: string;
  locale: string;
  confirm_token_hash: string | null;
  confirm_expires_at: string | null;
  confirm_sent_at: string | null;
  created_at: string;
  confirmed_at: string | null;
  unsubscribed_at: string | null;
}

export function unsubscribeCode(id: string): string {
  return `${id}.${hmac('unsub', id).slice(0, 32)}`;
}

export function unsubscribeLink(id: string): string {
  return siteUrl(`/strona/newsletter?wypisz=${encodeURIComponent(unsubscribeCode(id))}`);
}

function sendConfirmation(row: { id: string; email: string; locale: string }, token: string): void {
  const link = siteUrl(`/strona/newsletter?potwierdz=${encodeURIComponent(token)}`);
  const en = row.locale === 'en';
  enqueue({
    channel: 'email',
    recipient: row.email,
    subject: en ? 'Confirm your Eternal newsletter subscription' : 'Potwierdź zapis na newsletter Eternal',
    body: en
      ? `Hello,\n\nplease confirm your subscription to the Eternal newsletter: ${link}\n\nThe link is valid for ${CONFIRM_TTL_DAYS} days. If you did not sign up, ignore this message — without confirmation we will not send anything else.\n\nUnsubscribe at any time: ${unsubscribeLink(row.id)}`
      : `Dzień dobry,\n\nprosimy o potwierdzenie zapisu na newsletter Eternal: ${link}\n\nLink jest ważny ${CONFIRM_TTL_DAYS} dni. Jeśli to nie Ty, zignoruj tę wiadomość — bez potwierdzenia nie wyślemy nic więcej.\n\nWypisanie w każdej chwili: ${unsubscribeLink(row.id)}`,
    dedupeKey: `newsletter-confirm:${row.id}:${sha(token).slice(0, 12)}`,
  });
}

export function subscribeNewsletter(
  input: { email: string; consent: boolean; consentVersion?: string; source?: string; locale?: 'pl' | 'en' },
  ip?: string,
  opts: { skipLimit?: boolean } = {},
): { ok: true } {
  if (!config.site.newsletter) throw new HttpError(404, 'newsletter_disabled');
  if (!opts.skipLimit) formLimiter.check(`newsletter:${ip ?? 'unknown'}`);
  if (input.consent !== true) throw badRequest('consent_required');
  if (input.consentVersion && input.consentVersion !== NEWSLETTER_CONSENT.version) throw new HttpError(409, 'consent_version_changed');
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) throw badRequest('invalid_email');
  const locale = input.locale === 'en' ? 'en' : 'pl';
  const consentText = fill(NEWSLETTER_CONSENT.text[locale], siteCompany());
  const token = randomBytes(24).toString('base64url');
  const now = nowIso();
  const expires = new Date(Date.now() + CONFIRM_TTL_DAYS * 86_400_000).toISOString();
  const existing = getDb().prepare('SELECT * FROM newsletter_subscriber WHERE email = ?').get(email) as SubscriberRow | undefined;
  if (existing?.status === 'potwierdzony') return { ok: true };
  if (existing?.status === 'oczekuje' && existing.confirm_sent_at && Date.now() - Date.parse(existing.confirm_sent_at) < 10 * 60_000) return { ok: true };
  let id = existing?.id;
  if (existing) {
    getDb()
      .prepare(
        "UPDATE newsletter_subscriber SET status = 'oczekuje', consent_version = ?, consent_text = ?, source = ?, locale = ?, ip_hash = ?, confirm_token_hash = ?, confirm_expires_at = ?, confirm_sent_at = ?, unsubscribed_at = NULL WHERE id = ?",
      )
      .run(NEWSLETTER_CONSENT.version, consentText, input.source ?? 'strona', locale, ipHash(ip), sha(token), expires, now, existing.id);
  } else {
    id = newId();
    getDb()
      .prepare(
        `INSERT INTO newsletter_subscriber (id, email, status, consent_version, consent_text, source, locale, ip_hash, confirm_token_hash, confirm_expires_at, confirm_sent_at, created_at)
         VALUES (?, ?, 'oczekuje', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, email, NEWSLETTER_CONSENT.version, consentText, input.source ?? 'strona', locale, ipHash(ip), sha(token), expires, now, now);
  }
  sendConfirmation({ id: id as string, email, locale }, token);
  audit({ display: 'Strona: newsletter', ip }, { action: 'C', subtype: 'newsletter-subscribe', entityRef: `urn:eternal:newsletter:${id}`, detail: { source: input.source ?? 'strona', version: NEWSLETTER_CONSENT.version } });
  return { ok: true };
}

export function confirmNewsletter(token: string, ip?: string): { status: 'potwierdzony' } {
  const row = getDb().prepare('SELECT * FROM newsletter_subscriber WHERE confirm_token_hash = ?').get(sha(token)) as SubscriberRow | undefined;
  if (!row) throw notFound('token_invalid');
  if (!row.confirm_expires_at || row.confirm_expires_at < nowIso()) throw new HttpError(410, 'token_expired');
  getDb().prepare("UPDATE newsletter_subscriber SET status = 'potwierdzony', confirmed_at = ?, confirm_token_hash = NULL, confirm_expires_at = NULL WHERE id = ?").run(nowIso(), row.id);
  audit({ display: 'Strona: newsletter', ip }, { action: 'U', subtype: 'newsletter-confirm', entityRef: `urn:eternal:newsletter:${row.id}`, detail: { version: row.consent_version } });
  return { status: 'potwierdzony' };
}

export function unsubscribeNewsletter(code: string, ip?: string): { status: 'wypisany' } {
  const [id, sig] = code.split('.');
  const expected = id ? hmac('unsub', id).slice(0, 32) : '';
  if (!id || !sig || sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) throw notFound('link_invalid');
  const row = getDb().prepare('SELECT id, status FROM newsletter_subscriber WHERE id = ?').get(id) as { id: string; status: string } | undefined;
  if (!row) throw notFound('link_invalid');
  if (row.status !== 'wypisany') {
    getDb().prepare("UPDATE newsletter_subscriber SET status = 'wypisany', unsubscribed_at = ?, confirm_token_hash = NULL WHERE id = ?").run(nowIso(), id);
    audit({ display: 'Strona: newsletter', ip }, { action: 'U', subtype: 'newsletter-unsubscribe', entityRef: `urn:eternal:newsletter:${id}` });
  }
  return { status: 'wypisany' };
}

// --- panel operatora ---------------------------------------------------------------------------------------------------

export function isSiteOperator(user: Pick<AppUser, 'roles' | 'org_id'>): boolean {
  const operatorOrg = config.site.operatorOrgId || defaultOrgId();
  return user.roles.includes('admin') && !!operatorOrg && staffOrgId(user) === operatorOrg;
}

export const LEAD_STATUSES = ['nowe', 'w-toku', 'zamkniete'] as const;

export function listLeads(actor: AuditActor, status?: string) {
  const rows = getDb()
    .prepare(`SELECT * FROM site_lead ${status ? 'WHERE status = ?' : ''} ORDER BY created_at DESC LIMIT 500`)
    .all(...(status ? [status] : [])) as Record<string, unknown>[];
  audit(actor, { action: 'R', subtype: 'site-leads', detail: { count: rows.length } });
  return rows.map((r) => ({
    id: r.id as string,
    createdAt: r.created_at as string,
    name: r.name as string,
    email: r.email as string,
    phone: (r.phone as string) ?? undefined,
    organization: (r.organization as string) ?? undefined,
    role: (r.role as string) ?? undefined,
    topic: r.topic as string,
    message: r.message as string,
    newsletterRequested: !!r.newsletter_requested,
    status: r.status as string,
    note: (r.note as string) ?? undefined,
    handledAt: (r.handled_at as string) ?? undefined,
  }));
}

export function updateLead(actor: AuditActor, user: Pick<AppUser, 'id'>, id: string, patch: { status?: (typeof LEAD_STATUSES)[number]; note?: string }) {
  const r = getDb().prepare('SELECT id FROM site_lead WHERE id = ?').get(id);
  if (!r) throw notFound('lead_not_found');
  getDb()
    .prepare('UPDATE site_lead SET status = COALESCE(?, status), note = COALESCE(?, note), handled_by = ?, handled_at = ? WHERE id = ?')
    .run(patch.status ?? null, patch.note ?? null, user.id, nowIso(), id);
  audit(actor, { action: 'U', subtype: 'site-lead-update', entityRef: `urn:eternal:site-lead:${id}`, detail: { status: patch.status } });
  return { ok: true };
}

export function newsletterOverview(actor: AuditActor) {
  const counts = Object.fromEntries((getDb().prepare('SELECT status, COUNT(*) AS n FROM newsletter_subscriber GROUP BY status').all() as { status: string; n: number }[]).map((r) => [r.status, Number(r.n)]));
  const recent = getDb()
    .prepare('SELECT id, email, status, source, consent_version, created_at, confirmed_at, unsubscribed_at FROM newsletter_subscriber ORDER BY created_at DESC LIMIT 100')
    .all() as Record<string, unknown>[];
  audit(actor, { action: 'R', subtype: 'newsletter-list', detail: { count: recent.length } });
  return {
    counts: { oczekuje: counts.oczekuje ?? 0, potwierdzony: counts.potwierdzony ?? 0, wypisany: counts.wypisany ?? 0 },
    consentVersion: NEWSLETTER_CONSENT.version,
    items: recent.map((r) => ({
      id: r.id as string,
      email: r.email as string,
      status: r.status as string,
      source: r.source as string,
      consentVersion: r.consent_version as string,
      createdAt: r.created_at as string,
      confirmedAt: (r.confirmed_at as string) ?? undefined,
      unsubscribedAt: (r.unsubscribed_at as string) ?? undefined,
    })),
  };
}

/** Eksport potwierdzonych adresów z dowodem zgody i linkiem wypisu (do narzędzia wysyłki z umową powierzenia). */
export function newsletterCsv(actor: AuditActor): string {
  const rows = getDb().prepare("SELECT * FROM newsletter_subscriber WHERE status = 'potwierdzony' ORDER BY confirmed_at").all() as unknown as SubscriberRow[];
  const esc = (v: string) => (/[",;\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);
  const lines = ['email;potwierdzono;wersja_zgody;zrodlo;jezyk;link_wypisu', ...rows.map((r) => [r.email, r.confirmed_at ?? '', r.consent_version, r.source, r.locale, unsubscribeLink(r.id)].map(esc).join(';'))];
  audit(actor, { action: 'E', subtype: 'newsletter-export', detail: { count: rows.length } });
  return `﻿${lines.join('\n')}\n`;
}
