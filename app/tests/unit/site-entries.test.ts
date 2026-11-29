import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../../server/auth/passwords.js';
import { generateTotpSecret, totpCode } from '../../server/auth/totp.js';
import { createUser, findUserByFhirRef, updateUser } from '../../server/auth/users.js';
import { config } from '../../server/config.js';
import { LEGAL_DOCS, PLANS } from '../../server/content/website.js';
import { getDb } from '../../server/db.js';
import { appForUrl, doctorSlug, htmlForUrl, isDoctorEntry, slugify, withTitle } from '../../server/services/entries.js';
import { Client, ORIGIN } from './client.js';
import { orgFixture, PW } from './fixture.js';

/**
 * Strona projektu (cennik — propozycja, model kosztów, dokumenty, kontakt, newsletter z podwójnym potwierdzeniem)
 * i trzy osobne wejścia (Pacjent, Placówka, Lekarz): manifesty PWA, wejścia danej placówki i lekarza, logowanie.
 */

const PATIENT_PW = 'Wejscie-Pacjenta-2026';

describe('Strona projektu — treści', () => {
  it('cennik to propozycja; dokumenty prawne bez pustych pól wzoru; skróty adresów bez polskich znaków', () => {
    expect(PLANS.map((p) => p.id)).toEqual(['patient', 'solo', 'small', 'clinic', 'clinic-pro']);
    expect(PLANS.find((p) => p.id === 'clinic')).toMatchObject({ priceFrom: 499, priceTo: 999 });
    expect(LEGAL_DOCS.map((d) => d.id)).toEqual(['regulamin', 'prywatnosc', 'cookies']);
    expect(slugify('Centrum Medyczne Łódź — Żoliborz')).toBe('centrum-medyczne-lodz-zoliborz');
    expect(doctorSlug('lek. Anna Nowicka')).toBe('anna-nowicka');
    expect(doctorSlug('dr n. med. Jan Kowalski')).toBe('jan-kowalski');
  });

  it('adres strony wybiera aplikację i wstrzykuje jej manifest, kolor i ikonę', () => {
    expect(appForUrl('/')).toEqual({ app: 'pacjent' });
    expect(appForUrl('/panel/pacjenci?app=lekarz')).toEqual({ app: 'lekarz' });
    expect(appForUrl('/panel/kalendarz')).toEqual({ app: 'placowka' });
    expect(appForUrl('/lekarz/anna-nowicka')).toEqual({ app: 'lekarz', l: 'anna-nowicka' });
    expect(appForUrl('/placowka/centrum')).toEqual({ app: 'placowka', o: 'centrum' });
    expect(appForUrl('/placowka/%E0%A4%A')).toEqual({ app: 'placowka', o: '%E0%A4%A' });
    expect(withTitle('lek.', 'lek. Anna Nowicka')).toBe('lek. Anna Nowicka');
    expect(withTitle('dr n. med.', 'Piotr Zieliński')).toBe('dr n. med. Piotr Zieliński');
    expect(withTitle(undefined, 'Jan Kowalski')).toBe('Jan Kowalski');
    expect([isDoctorEntry('lekarz'), isDoctorEntry('lekarz-dentysta'), isDoctorEntry(undefined), isDoctorEntry('pielegniarka'), isDoctorEntry('fizjoterapeuta')]).toEqual([true, true, true, false, false]);
    const html = '<head><meta name="theme-color" content="#0e6f78" /><link rel="icon" href="/icon.svg" type="image/svg+xml" /><link rel="manifest" href="/manifest.webmanifest" /><title>Eternal</title></head>';
    const out = htmlForUrl(html, '/lekarz/anna-nowicka');
    expect(out).toContain('href="/manifest/lekarz.webmanifest?l=anna-nowicka"');
    expect(out).toContain('content="#1e3a6e"');
    expect(out).toContain('<title>Eternal Lekarz</title>');
    expect(out).toContain('apple-touch-icon" href="/apps/lekarz-192.png"');
  });
});

describe('Strona projektu i wejścia — API', () => {
  let fx: Awaited<ReturnType<typeof orgFixture>>;
  const anon = () => new Client(fx.app);
  const outbox = (to: string) => getDb().prepare('SELECT subject, body FROM outbox WHERE recipient = ? ORDER BY created_at').all(to) as { subject: string; body: string }[];

  beforeAll(async () => {
    fx = await orgFixture({ patientAccount: true });
    const user = findUserByFhirRef(fx.patient.ref)!;
    updateUser(user.id, { password_hash: await hashPassword(PATIENT_PW) });
  });
  afterAll(async () => {
    await fx?.app.close();
  });

  it('treści publiczne: dane administratora z .env (bez nich — wersja robocza), dokumenty z wypełnionymi polami', async () => {
    const s = await anon().req('GET', '/api/public/site');
    expect(s.status).toBe(200);
    expect(s.json.company.draft).toBe(true);
    expect(s.json.pricing.note.pl).toMatch(/propozycja/);
    expect(s.json.economics.stages.map((x: { id: string }) => x.id)).toEqual(['demo', 'mvp', 'mlp', 'final']);
    expect(s.json.economics.stages[1].total).toBeCloseTo(4003.18, 1);
    expect(s.json.consents.newsletter.text.pl).not.toContain('{company}');
    const prev = { ...config.site };
    Object.assign(config.site, { companyName: 'Eternal Sp. z o.o. (test)', address: 'ul. Testowa 1, 60-001 Poznań', contactEmail: 'kontakt@eternal.test', nip: '0000000000' });
    try {
      const doc = await anon().req('GET', '/api/public/site/legal/regulamin');
      expect(doc.json.company).toBe('complete');
      const text = JSON.stringify(doc.json.sections);
      expect(text).toContain('Eternal Sp. z o.o. (test)');
      expect(text).toContain('art. 8 ustawy');
      expect(text).not.toMatch(/\{(company|email|address|nip|krs|url|effective|dpo)\}/);
      expect((await anon().req('GET', '/api/public/site')).json.company.draft).toBe(false);
    } finally {
      Object.assign(config.site, prev);
    }
    expect((await anon().req('GET', '/api/public/site/legal/nieznany')).status).toBe(404);
  });

  it('formularz kontaktowy: walidacja, pułapka na roboty, zapis i powiadomienie zespołu bez treści wiadomości', async () => {
    const prev = config.site.contactEmail;
    config.site.contactEmail = 'zespol@eternal.test';
    try {
      const base = { name: 'Jan Testowy', email: 'jan@klinika.test', topic: 'pilot', message: 'Chcemy pilotaż w poradni endokrynologicznej.', organization: 'Poradnia Test' };
      expect((await anon().req('POST', '/api/public/site/contact', { ...base, email: 'zly-adres' })).json.error).toBe('invalid_email');
      expect((await anon().req('POST', '/api/public/site/contact', { ...base, topic: 'xyz' })).json.error).toBe('invalid_topic');
      expect((await anon().req('POST', '/api/public/site/contact', { ...base, website: 'http://spam' })).status).toBe(200);
      expect(Number((getDb().prepare('SELECT COUNT(*) AS n FROM site_lead').get() as { n: number }).n)).toBe(0);
      const ok = await anon().req('POST', '/api/public/site/contact', { ...base, newsletter: true });
      expect(ok.status).toBe(200);
      expect(Number((getDb().prepare('SELECT COUNT(*) AS n FROM site_lead').get() as { n: number }).n)).toBe(1);
      const team = outbox('zespol@eternal.test');
      expect(team).toHaveLength(1);
      expect(team[0].body).not.toContain('endokrynologicznej');
      expect(team[0].body).toContain('/panel/admin?tab=site');
      // zapis na newsletter z formularza — tylko po potwierdzeniu linkiem
      expect(outbox('jan@klinika.test')[0].subject).toMatch(/Potwierdź/);
    } finally {
      config.site.contactEmail = prev;
    }
  });

  it('newsletter: zgoda wymagana, podwójne potwierdzenie, ta sama odpowiedź dla każdego adresu, wypisanie podpisanym linkiem', async () => {
    expect((await anon().req('POST', '/api/public/newsletter', { email: 'ala@test.pl', consent: false })).json.error).toBe('consent_required');
    expect((await anon().req('POST', '/api/public/newsletter', { email: 'ala@test.pl', consent: true, consentVersion: 'stara/1' })).json.error).toBe('consent_version_changed');
    const r = await anon().req('POST', '/api/public/newsletter', { email: 'Ala@Test.pl', consent: true, source: 'strona' });
    expect(r.json).toEqual({ ok: true });
    const row = getDb().prepare('SELECT * FROM newsletter_subscriber WHERE email = ?').get('ala@test.pl') as Record<string, string>;
    expect(row.status).toBe('oczekuje');
    expect(row.consent_text).toMatch(/newsletter Eternal/);
    expect(row.ip_hash).toBeTruthy();
    const mail = outbox('ala@test.pl');
    expect(mail).toHaveLength(1);
    const token = decodeURIComponent(/potwierdz=([^\s]+)/.exec(mail[0].body)![1]);
    expect(JSON.stringify(getDb().prepare('SELECT * FROM newsletter_subscriber').all())).not.toContain(token);
    expect((await anon().req('POST', '/api/public/newsletter/confirm', { token: 'x'.repeat(20) })).status).toBe(404);
    expect((await anon().req('POST', '/api/public/newsletter/confirm', { token })).json.status).toBe('potwierdzony');
    expect((await anon().req('POST', '/api/public/newsletter/confirm', { token })).status).toBe(404);
    // ponowny zapis potwierdzonego adresu — ta sama odpowiedź, bez nowego e-maila
    expect((await anon().req('POST', '/api/public/newsletter', { email: 'ala@test.pl', consent: true })).json).toEqual({ ok: true });
    expect(outbox('ala@test.pl')).toHaveLength(1);
    const code = decodeURIComponent(/wypisz=([^\s]+)/.exec(mail[0].body)![1]);
    expect((await anon().req('POST', '/api/public/newsletter/unsubscribe', { code: `${code.split('.')[0]}.${'0'.repeat(32)}` })).status).toBe(404);
    expect((await anon().req('POST', '/api/public/newsletter/unsubscribe', { code })).json.status).toBe('wypisany');
    expect((getDb().prepare('SELECT status FROM newsletter_subscriber WHERE email = ?').get('ala@test.pl') as { status: string }).status).toBe('wypisany');
  });

  it('panel operatora: tylko administrator organizacji operatora; zapytania, statusy i eksport CSV potwierdzonych', async () => {
    expect((await fx.clients.doctor.req('GET', '/api/admin/site/leads')).status).toBe(403);
    expect((await fx.clients.other.req('GET', '/api/admin/site/leads')).status).toBe(403);
    const leads = await fx.clients.admin.req('GET', '/api/admin/site/leads');
    expect(leads.status).toBe(200);
    expect(leads.json.items[0]).toMatchObject({ email: 'jan@klinika.test', topic: 'pilot', status: 'nowe', newsletterRequested: true });
    expect((await fx.clients.admin.req('PUT', `/api/admin/site/leads/${leads.json.items[0].id}`, { status: 'w-toku', note: 'Umówić rozmowę' })).status).toBe(200);
    const nl = await fx.clients.admin.req('GET', '/api/admin/site/newsletter');
    expect(nl.json.counts).toMatchObject({ oczekuje: 1, wypisany: 1 });
    // potwierdzenie drugiego adresu i eksport
    const mail = outbox('jan@klinika.test');
    const token = decodeURIComponent(/potwierdz=([^\s]+)/.exec(mail[0].body)![1]);
    await anon().req('POST', '/api/public/newsletter/confirm', { token });
    const csv = await fx.app.inject({ method: 'GET', url: '/api/admin/site/newsletter.csv', headers: { cookie: fx.clients.admin.cookie, origin: ORIGIN, host: 'localhost:3000' } });
    expect(csv.statusCode).toBe(200);
    expect(csv.body).toContain('email;potwierdzono;wersja_zgody');
    expect(csv.body).toContain('jan@klinika.test');
    expect(csv.body).not.toContain('ala@test.pl');
    expect(csv.body).toContain('/strona/newsletter?wypisz=');
  });

  it('manifesty PWA: osobne dla Pacjenta, Placówki i Lekarza; z kluczem — nazwa danej placówki albo lekarza', async () => {
    const get = async (u: string) => {
      const r = await fx.app.inject({ method: 'GET', url: u });
      expect(r.headers['content-type']).toContain('application/manifest+json');
      return r.json();
    };
    const p = await get('/manifest/pacjent.webmanifest');
    const c = await get('/manifest/placowka.webmanifest');
    const d = await get('/manifest/lekarz.webmanifest');
    expect([p.name, c.name, d.name]).toEqual(['Eternal Pacjent', 'Eternal Placówka', 'Eternal Lekarz']);
    expect(new Set([p.id, c.id, d.id]).size).toBe(3);
    expect(new Set([p.theme_color, c.theme_color, d.theme_color]).size).toBe(3);
    expect(p.icons[1].src).toBe('/apps/pacjent-192.png');
    expect((await fx.app.inject({ method: 'GET', url: '/manifest/inna.webmanifest' })).statusCode).toBe(404);
    const entries = await fx.clients.admin.req('GET', '/api/admin/entries');
    expect(entries.status).toBe(200);
    expect(entries.json.apps.map((a: { bundleId: string }) => a.bundleId)).toEqual(['pl.eternal.app', 'pl.eternal.placowka', 'pl.eternal.lekarz']);
    expect(entries.json.clinic.qr).toMatch(/^data:image\/png;base64,/);
    const clinicKey = entries.json.clinic.key as string;
    const doctorKey = (entries.json.doctors[0].url as string).split('/lekarz/')[1];
    const cm = await get(`/manifest/placowka.webmanifest?o=${clinicKey}`);
    expect(cm.name).toContain(entries.json.clinic.name);
    expect(cm.start_url).toBe(`/placowka/${clinicKey}`);
    const dm = await get(`/manifest/lekarz.webmanifest?l=${doctorKey}`);
    expect(dm.start_url).toBe(`/lekarz/${doctorKey}`);
    expect((await anon().req('GET', `/api/public/entry/clinic/${clinicKey}`)).json.orgId).toBe(fx.orgId);
    expect((await anon().req('GET', `/api/public/entry/doctor/${doctorKey}`)).json).toMatchObject({ orgId: fx.orgId, practitionerId: entries.json.doctors[0].practitionerId });
    expect((await anon().req('GET', '/api/public/entry/clinic/nie-ma-takiej')).status).toBe(404);
  });

  it('logowanie do właściwej aplikacji: personel nie wejdzie do aplikacji pacjenta, rejestracja — do aplikacji lekarza; token mobilny dla personelu tylko w Placówce i Lekarzu', async () => {
    const login = (email: string, password: string, extra: Record<string, string>) => anon().req('POST', '/api/auth/login', { email, password, ...extra });
    expect((await login('lekarz@fx.local', PW, { app: 'patient' })).json).toMatchObject({ error: 'wrong_app', details: { use: 'clinic' } });
    expect((await login('recepcja@fx.local', PW, { app: 'doctor' })).json).toMatchObject({ error: 'wrong_app', details: { use: 'clinic' } });
    const patientEmail = findUserByFhirRef(fx.patient.ref)!.email;
    expect((await login(patientEmail, PATIENT_PW, { app: 'clinic' })).json).toMatchObject({ error: 'wrong_app', details: { use: 'patient' } });
    // stara aplikacja mobilna (bez parametru) — personel bez tokenu, jak dotąd
    expect((await login('lekarz@fx.local', PW, { client: 'mobile' })).json.token).toBeUndefined();
    const doc = await login('lekarz@fx.local', PW, { client: 'mobile', app: 'doctor' });
    expect(doc.status).toBe(200);
    expect(doc.json.token).toBeTruthy();
    expect(doc.json.mfa.required).toBe(true);
    const rec = await login('recepcja@fx.local', PW, { client: 'mobile', app: 'clinic' });
    expect(rec.json.token).toBeTruthy();
    const pat = await login(patientEmail, PATIENT_PW, { client: 'mobile', app: 'patient' });
    expect(pat.json.token).toBeTruthy();
    const audit = getDb().prepare("SELECT COUNT(*) AS n FROM audit_log WHERE subtype = 'login-wrong-app'").get() as { n: number };
    expect(Number(audit.n)).toBe(3);
  });

  it('aplikacja mobilna Eternal Lekarz: token po dwuetapowym logowaniu, własna kolejka dnia, przygotowanie wizyty i wiadomości — każdy odczyt w dzienniku', async () => {
    const secret = generateTotpSecret();
    const u = createUser({ email: 'lekarz-mobile@fx.local', passwordHash: await hashPassword(PW), roles: ['practitioner'], fhirRef: `Practitioner/${fx.ctx.doctor.id}`, displayName: 'lek. Jan Testowy (telefon)', emailVerified: true, orgId: fx.orgId });
    updateUser(u.id, { totp_secret: secret, totp_enabled: true });
    const login = await anon().req('POST', '/api/auth/login', { email: 'lekarz-mobile@fx.local', password: PW, client: 'mobile', app: 'doctor' });
    const token = login.json.token as string;
    expect(token).toBeTruthy();
    const bearer = (method: 'GET' | 'POST', url: string, payload?: unknown) =>
      fx.app.inject({ method, url, payload: payload === undefined ? undefined : JSON.stringify(payload), headers: { authorization: `Bearer ${token}`, ...(payload !== undefined ? { 'content-type': 'application/json' } : {}) } });
    // przed drugim krokiem dane personelu są niedostępne
    expect((await bearer('GET', '/api/staff/inbox?filter=all&mine=true')).statusCode).toBe(403);
    expect((await bearer('POST', '/api/auth/mfa/verify', { code: totpCode(secret) })).statusCode).toBe(200);
    const inbox = await bearer('GET', `/api/staff/inbox?filter=all&mine=true&date=${fx.day}`);
    expect(inbox.statusCode).toBe(200);
    const items = inbox.json().items as { appointment: { id: string; practitionerId?: string } }[];
    expect(items.map((i) => i.appointment.id)).toContain(fx.appt.id);
    expect(items.every((i) => i.appointment.practitionerId === fx.ctx.doctor.id)).toBe(true);
    expect((await bearer('GET', `/api/staff/appointments/${fx.appt.id}/prep`)).statusCode).toBe(200);
    expect((await bearer('GET', '/api/staff/threads')).statusCode).toBe(200);
    const logged = getDb().prepare("SELECT subtype FROM audit_log WHERE actor_user_id = ? AND subtype IN ('inbox-list', 'visit-prep')").all(u.id) as { subtype: string }[];
    expect(new Set(logged.map((r) => r.subtype))).toEqual(new Set(['inbox-list', 'visit-prep']));
  });
});
