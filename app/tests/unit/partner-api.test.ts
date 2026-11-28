import { createHmac } from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { config } from '../../server/config.js';
import { getDb } from '../../server/db.js';
import { bus } from '../../server/events.js';
import { assertWebhookUrl, runWebhookDeliveries, signPayload, startWebhookListener } from '../../server/services/partnerApi.js';
import { orgFixture } from './fixture.js';
import { makePatient } from './helpers.js';

/**
 * API dla partnerów (D15): OAuth 2.0 client credentials → fasada FHIR w zakresie jednej placówki, zakresy
 * system/<Typ>.read, dziennik „API: <nazwa>”, Patient/$summary, webhooki z samymi referencjami i podpisem HMAC.
 */

describe('API partnerów', () => {
  let fx: Awaited<ReturnType<typeof orgFixture>>;
  let clientId = '';
  let clientSecret = '';
  let clientRowId = '';
  let token = '';
  let stop: () => void = () => undefined;
  const received: { headers: http.IncomingHttpHeaders; body: string }[] = [];
  let server: http.Server;
  let hookUrl = '';

  const form = (o: Record<string, string>) => new URLSearchParams(o).toString();
  const tokenReq = (payload: string, headers: Record<string, string> = {}) =>
    fx.app.inject({ method: 'POST', url: '/oauth2/token', payload, headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers } });
  const fhirGet = (url: string, t = token) => fx.app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${t}` } });

  beforeAll(async () => {
    fx = await orgFixture();
    stop = startWebhookListener();
    server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        received.push({ headers: req.headers, body });
        res.writeHead(204).end();
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    hookUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/eternal`;
  });
  afterAll(async () => {
    stop();
    server?.close();
    await fx?.app.close();
  });

  it('administrator tworzy klienta: wymagany cel i potwierdzenie podstawy prawnej; sekret pokazany raz', async () => {
    expect((await fx.clients.doctor.req('POST', '/api/admin/api-clients', {})).status).toBe(403);
    const noBasis = await fx.clients.admin.req('POST', '/api/admin/api-clients', { name: 'EDM partnera', scopes: ['system/Patient.read'], purpose: 'Synchronizacja kartoteki', legalBasisConfirmed: false });
    expect(noBasis.json.error).toBe('legal_basis_required');
    const r = await fx.clients.admin.req('POST', '/api/admin/api-clients', {
      name: 'EDM partnera (test)',
      scopes: ['system/Patient.read', 'system/Appointment.read', 'system/DiagnosticReport.read'],
      purpose: 'Synchronizacja kartoteki i terminów',
      contact: 'it@partner.example',
      legalBasisConfirmed: true,
    });
    expect(r.status, JSON.stringify(r.json)).toBe(200);
    clientId = r.json.client.clientId;
    clientSecret = r.json.clientSecret;
    clientRowId = r.json.client.id;
    expect(clientSecret).toMatch(/^ets_/);
    const list = await fx.clients.admin.req('GET', '/api/admin/api-clients');
    expect(JSON.stringify(list.json)).not.toContain(clientSecret);
    expect(list.json.items[0].secretHint).toBe(clientSecret.slice(-4));
    // sekret przechowywany jako skrót
    expect(JSON.stringify(getDb().prepare('SELECT * FROM api_client').all())).not.toContain(clientSecret);
  });

  it('token: client_secret_post i client_secret_basic; zły sekret 401; zakres spoza klienta 400', async () => {
    const bad = await tokenReq(form({ grant_type: 'client_credentials', client_id: clientId, client_secret: 'ets_zly' }));
    expect(bad.statusCode).toBe(401);
    expect(bad.json().error).toBe('invalid_client');
    expect((await tokenReq(form({ grant_type: 'password', client_id: clientId, client_secret: clientSecret }))).json().error).toBe('unsupported_grant_type');
    expect((await tokenReq(form({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret, scope: 'system/Observation.read' }))).json().error).toBe('invalid_scope');
    const post = await tokenReq(form({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }));
    expect(post.statusCode).toBe(200);
    expect(post.headers['cache-control']).toBe('no-store');
    expect(post.json()).toMatchObject({ token_type: 'Bearer', expires_in: 3600 });
    const basic = await tokenReq(form({ grant_type: 'client_credentials', scope: 'system/Patient.read' }), { authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}` });
    expect(basic.json().scope).toBe('system/Patient.read');
    token = post.json().access_token;
    expect(token).toMatch(/^etp_/);
    const smart = await fx.app.inject({ method: 'GET', url: '/.well-known/smart-configuration' });
    expect(smart.json().grant_types_supported).toEqual(['client_credentials']);
  });

  it('FHIR: tylko placówka klienta, tylko typy z zakresu, wpis „API: …” w dzienniku', async () => {
    const own = await fhirGet(`/fhir/R4/Patient/${fx.patient.patient.id}`);
    expect(own.statusCode).toBe(200);
    expect(own.json().id).toBe(fx.patient.patient.id);
    // pacjent innej placówki
    const foreign = await makePatient('Obca', 'Pacjentka', { verified: true, account: false });
    const other = await fx.clients.other.req('POST', '/api/staff/patients', { given: 'Ewa', family: 'Inna', birthDate: '1980-01-01' });
    const otherId = other.json?.id ?? foreign.patient.id;
    expect([403, 404]).toContain((await fhirGet(`/fhir/R4/Patient/${otherId}`)).statusCode);
    // typ spoza zakresu
    expect((await fhirGet('/fhir/R4/Observation')).statusCode).toBe(403);
    const search = await fhirGet('/fhir/R4/Appointment');
    expect(search.statusCode).toBe(200);
    expect(search.json().resourceType).toBe('Bundle');
    const rows = getDb().prepare("SELECT actor_display, subtype FROM audit_log WHERE actor_display LIKE 'API:%' ORDER BY seq DESC LIMIT 20").all() as { actor_display: string; subtype: string }[];
    expect(rows.some((r) => r.subtype === 'fhir-read' && r.actor_display === 'API: EDM partnera (test)')).toBe(true);
    // bez tokenu i z fałszywym tokenem
    expect((await fx.app.inject({ method: 'GET', url: '/fhir/R4/Patient' })).statusCode).toBe(401);
    expect((await fhirGet('/fhir/R4/Patient', 'etp_falszywy')).statusCode).toBe(401);
    // token partnera nie działa na API aplikacji
    expect((await fx.app.inject({ method: 'GET', url: '/api/staff/patients', headers: { authorization: `Bearer ${token}` } })).statusCode).toBe(401);
  });

  it('Patient/$summary: dokument z Composition i sekcjami IPS, tylko typy z zakresu klienta', async () => {
    const r = await fhirGet(`/fhir/R4/Patient/${fx.patient.patient.id}/$summary`);
    expect(r.statusCode, r.body).toBe(200);
    const b = r.json();
    expect(b.type).toBe('document');
    expect(b.entry[0].resource.resourceType).toBe('Composition');
    expect(b.entry[0].resource.section.map((s: { code: { coding: { code: string }[] } }) => s.code.coding[0].code)).toEqual(['11450-4', '10160-0', '48765-2', '11369-6', '30954-2']);
    expect(b.entry.some((e: { resource: { resourceType: string } }) => e.resource.resourceType === 'Observation')).toBe(false);
  });

  it('webhook: tylko referencje, podpis HMAC, adresy prywatne zablokowane w produkcji', async () => {
    const created = await fx.clients.admin.req('POST', `/api/admin/api-clients/${clientRowId}/webhooks`, { url: hookUrl, events: ['appointment.changed', 'report.changed'] });
    expect(created.status, JSON.stringify(created.json)).toBe(200);
    const secret = created.json.secret as string;
    bus.publish({ type: 'appointment.changed', patientRef: fx.patient.ref, resourceRef: 'Appointment/abc123', orgIds: [fx.orgId] });
    bus.publish({ type: 'appointment.changed', patientRef: fx.patient.ref, resourceRef: 'Appointment/obca', orgIds: [fx.otherOrgId] });
    bus.publish({ type: 'message.changed', patientRef: fx.patient.ref, orgIds: [fx.orgId] });
    expect(await runWebhookDeliveries()).toBe(1);
    expect(received).toHaveLength(1);
    const { headers, body } = received[0];
    const payload = JSON.parse(body);
    expect(payload).toMatchObject({ event: 'appointment.changed', resource: { reference: 'Appointment/abc123' }, patient: { reference: fx.patient.ref } });
    expect(Object.keys(payload).sort()).toEqual(['event', 'id', 'occurredAt', 'patient', 'resource']);
    const ts = headers['x-eternal-timestamp'] as string;
    expect(headers['x-eternal-signature']).toBe(`sha256=${createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex')}`);
    expect(signPayload(secret, ts, body)).toBe(headers['x-eternal-signature']);
    // pacjent w dwóch placówkach: zdarzenie o zasobie innej placówki nie trafia do partnera
    received.length = 0;
    bus.publish({ type: 'appointment.changed', patientRef: fx.patient.ref, resourceRef: 'Appointment/nie-istnieje', orgIds: [fx.orgId, fx.otherOrgId] });
    bus.publish({ type: 'appointment.changed', patientRef: fx.patient.ref, resourceRef: `Appointment/${fx.appt.id}`, orgIds: [fx.orgId, fx.otherOrgId] });
    await new Promise((r) => setTimeout(r, 50));
    expect(await runWebhookDeliveries()).toBe(1);
    expect(JSON.parse(received[0].body).resource.reference).toBe(`Appointment/${fx.appt.id}`);
    // produkcja: tylko https i bez adresów prywatnych
    const prod = config.isProduction;
    (config as { isProduction: boolean }).isProduction = true;
    try {
      await expect(assertWebhookUrl(hookUrl)).rejects.toThrow(/https_required/);
      await expect(assertWebhookUrl('https://10.0.0.5/hook')).rejects.toThrow(/private_address_blocked/);
      await expect(assertWebhookUrl('https://[::1]/hook')).rejects.toThrow(/private_address_blocked/);
      await expect(assertWebhookUrl('https://169.254.169.254/latest')).rejects.toThrow(/private_address_blocked/);
    } finally {
      (config as { isProduction: boolean }).isProduction = prod;
    }
  });

  it('karta dla nabywcy AI: 10 obszarów z danymi z konfiguracji, zastrzeżenie o źródle; bez sekretów', async () => {
    expect((await fx.clients.reception.req('GET', '/api/admin/ai-buyer-card')).status).toBe(403);
    const r = await fx.clients.admin.req('GET', '/api/admin/ai-buyer-card');
    expect(r.status).toBe(200);
    expect(r.json.areas).toHaveLength(10);
    expect(r.json.areas.map((a: { id: string }) => a.id)).toEqual(['potrzeba', 'zgodnosc', 'skutecznosc', 'praktyka', 'kompetencje', 'etyka', 'rodo', 'utrzymanie', 'umowa', 'bezpieczenstwo']);
    expect(r.json.source.note).toMatch(/nie zweryfikowano/);
    expect(r.json.areas.find((a: { id: string }) => a.id === 'skutecznosc').status).toBe('brak');
    expect(r.json.areas.find((a: { id: string }) => a.id === 'rodo').evidence.length).toBeGreaterThanOrEqual(3);
    expect(JSON.stringify(r.json)).not.toMatch(/apiKey|secret_hash|ets_|etp_/);
  });

  it('cofnięcie klienta unieważnia tokeny i wyłącza webhooki', async () => {
    expect((await fx.clients.admin.req('POST', `/api/admin/api-clients/${clientRowId}/revoke`)).json.status).toBe('revoked');
    expect((await fhirGet(`/fhir/R4/Patient/${fx.patient.patient.id}`)).statusCode).toBe(401);
    expect((await tokenReq(form({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }))).statusCode).toBe(401);
    const hooks = getDb().prepare("SELECT status FROM api_webhook WHERE client_id = ?").all(clientRowId) as { status: string }[];
    expect(hooks.every((h) => h.status === 'disabled')).toBe(true);
  });
});
