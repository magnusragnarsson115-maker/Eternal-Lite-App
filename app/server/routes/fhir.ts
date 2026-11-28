import type { Bundle, CapabilityStatement, Composition, DiagnosticReport, Patient, Resource, ResourceType } from '@medplum/fhirtypes';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { audit, listAudit, toAuditEvent } from '../audit.js';
import { actorOf, requireUser } from '../auth/sessions.js';
import { isStaff } from '../auth/users.js';
import { config } from '../config.js';
import { OBS_CATEGORY, TAG_PATIENT_VISIBLE } from '../fhir/constants.js';
import { fhir } from '../fhir/index.js';
import type { SearchParams } from '../fhir/repository.js';
import { authLimiter } from '../lib/ratelimit.js';
import { forbidden, HttpError, newId, notFound, nowIso } from '../lib/util.js';
import { requireModule } from '../modules.js';
import { issueToken, OAuthError, PARTNER_SCOPES, partnerActor, partnerCanRead, type PartnerAuth } from '../services/partnerApi.js';
import { patientCanViewRecords } from '../services/records.js';

/**
 * Fasada HL7 FHIR R4 (odczyt i wyszukiwanie) dla systemów zewnętrznych i aplikacji SMART-podobnych.
 * Uprawnienia jak w interfejsie: pacjent widzi wyłącznie swój przedział (compartment) i udostępnione mu dokumenty.
 */

const DIRECTORY: ResourceType[] = ['HealthcareService', 'Practitioner', 'PractitionerRole', 'Location', 'Organization'];
const CLINICAL: ResourceType[] = [
  'Patient',
  'Appointment',
  'Slot',
  'Schedule',
  'DiagnosticReport',
  'Observation',
  'DocumentReference',
  'Consent',
  'Communication',
  'MedicationStatement',
  'Questionnaire',
  'QuestionnaireResponse',
];
const RECEPTION: ResourceType[] = ['Patient', 'Appointment', 'Slot', 'Schedule', ...DIRECTORY];
const PATIENT_TYPES: ResourceType[] = [
  'Patient',
  'Appointment',
  'DiagnosticReport',
  'DocumentReference',
  'Observation',
  'Consent',
  'Communication',
  'MedicationStatement',
  'QuestionnaireResponse',
  'Questionnaire',
  ...DIRECTORY,
];

const PARTNER_TYPES = PARTNER_SCOPES.map((s) => s.slice('system/'.length, -'.read'.length) as ResourceType);

/** Kto pyta: sesja użytkownika albo klient API partnera (token etp_…, zakres jednej placówki). */
type Caller = { kind: 'user'; auth: ReturnType<typeof requireUser> } | { kind: 'partner'; partner: PartnerAuth };

function caller(req: FastifyRequest): Caller {
  if (req.partner) {
    requireModule('partner-api', { orgId: req.partner.client.orgId });
    return { kind: 'partner', partner: req.partner };
  }
  return { kind: 'user', auth: requireUser(req) };
}

function canRead(c: Caller, type: ResourceType): boolean {
  return c.kind === 'partner' ? partnerCanRead(c.partner, type) : allowedTypes(c.auth.user.roles).includes(type);
}

function allowedTypes(roles: string[]): ResourceType[] {
  if (roles.includes('practitioner')) return [...CLINICAL, ...DIRECTORY, ...(roles.includes('admin') ? (['AuditEvent'] as ResourceType[]) : [])];
  const out = new Set<ResourceType>();
  if (roles.includes('reception')) RECEPTION.forEach((t) => out.add(t));
  if (roles.includes('admin')) [...DIRECTORY, 'AuditEvent' as ResourceType].forEach((t) => out.add(t));
  if (roles.includes('patient')) PATIENT_TYPES.forEach((t) => out.add(t));
  return [...out];
}

function compartmentParams(type: ResourceType, patientRef: string): SearchParams | undefined {
  switch (type) {
    case 'Patient':
      return { _id: patientRef.split('/')[1] };
    case 'Appointment':
    case 'Consent':
      return { patient: patientRef };
    case 'DiagnosticReport':
    case 'DocumentReference':
      return { subject: patientRef, _tag: `${TAG_PATIENT_VISIBLE.system}|${TAG_PATIENT_VISIBLE.code}` };
    case 'Observation':
      return { subject: patientRef, category: `${OBS_CATEGORY}|vital-signs` };
    case 'Communication':
    case 'MedicationStatement':
    case 'QuestionnaireResponse':
      return { subject: patientRef };
    default:
      return undefined;
  }
}

function inCompartment(r: Resource, patientRef: string): boolean {
  const a = r as unknown as Record<string, unknown>;
  if (r.resourceType === 'Patient') return `Patient/${r.id}` === patientRef;
  if (DIRECTORY.includes(r.resourceType) || r.resourceType === 'Questionnaire') return true;
  const refs = [
    (a.subject as { reference?: string } | undefined)?.reference,
    (a.patient as { reference?: string } | undefined)?.reference,
    ...((a.participant as { actor?: { reference?: string } }[] | undefined)?.map((p) => p.actor?.reference) ?? []),
  ];
  if (!refs.includes(patientRef)) return false;
  if (r.resourceType === 'DiagnosticReport' || r.resourceType === 'DocumentReference') {
    return !!r.meta?.tag?.some((t) => t.system === TAG_PATIENT_VISIBLE.system && t.code === TAG_PATIENT_VISIBLE.code);
  }
  if (r.resourceType === 'Observation') {
    return !!(a.category as { coding?: { code?: string }[] }[] | undefined)?.some((c) => c.coding?.some((cd) => cd.code === 'vital-signs'));
  }
  return true;
}

function bundle(req: FastifyRequest, resources: Resource[]): Bundle {
  return {
    resourceType: 'Bundle',
    type: 'searchset',
    total: resources.length,
    link: [{ relation: 'self', url: `${config.publicUrl}${req.url}` }],
    entry: resources.map((r) => ({ fullUrl: `${config.publicUrl}/fhir/R4/${r.resourceType}/${r.id}`, resource: r, search: { mode: 'match' } })),
  };
}

function capability(): CapabilityStatement {
  const types = [...new Set([...CLINICAL, ...DIRECTORY, ...PARTNER_TYPES])];
  return {
    resourceType: 'CapabilityStatement',
    status: 'active',
    date: new Date().toISOString(),
    kind: 'instance',
    fhirVersion: '4.0.1',
    format: ['application/fhir+json'],
    software: { name: 'Eternal', version: '1.0.0' },
    implementation: { description: 'Eternal — aplikacja pacjenta i panel placówki', url: `${config.publicUrl}/fhir/R4` },
    rest: [
      {
        mode: 'server',
        security: {
          service: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/restful-security-service', code: 'OAuth' }] }],
          extension: [{ url: 'http://fhir-registry.smarthealthit.org/StructureDefinition/oauth-uris', extension: [{ url: 'token', valueUri: `${config.publicUrl}/oauth2/token` }] }],
          description:
            'Sesja aplikacji (ciasteczko), uprawnienia wg ról; pacjent — wyłącznie własny przedział danych. Systemy partnerów: OAuth 2.0 client credentials (zakresy system/<Typ>.read), wyłącznie dane jednej placówki.',
        },
        resource: types.map((type) => ({ type, interaction: [{ code: 'read' }, { code: 'search-type' }], ...(type === 'Patient' ? { operation: [{ name: 'summary', definition: 'http://hl7.org/fhir/uv/ips/OperationDefinition/summary' }] } : {}) })),
      },
    ],
  };
}

export async function fhirRoutes(app: FastifyInstance): Promise<void> {
  const send = (reply: import('fastify').FastifyReply, body: unknown) => reply.header('Content-Type', 'application/fhir+json; charset=utf-8').send(body);

  app.get('/fhir/R4/metadata', async (_req, reply) => send(reply, capability()));

  // --- OAuth 2.0 client credentials dla systemów partnerów (RFC 6749 §4.4, styl SMART Backend Services) -----------
  app.get('/.well-known/smart-configuration', async () => ({
    issuer: config.publicUrl,
    token_endpoint: `${config.publicUrl}/oauth2/token`,
    grant_types_supported: ['client_credentials'],
    token_endpoint_auth_methods_supported: ['client_secret_basic', 'client_secret_post'],
    scopes_supported: [...PARTNER_SCOPES],
    capabilities: ['client-confidential-symmetric'],
  }));
  app.get('/fhir/R4/.well-known/smart-configuration', async (_req, reply) => reply.redirect('/.well-known/smart-configuration'));

  app.post('/oauth2/token', async (req, reply) => {
    reply.header('Cache-Control', 'no-store').header('Pragma', 'no-cache');
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    let clientId = b.client_id;
    let clientSecret = b.client_secret;
    const basic = req.headers.authorization?.startsWith('Basic ') ? Buffer.from(req.headers.authorization.slice(6), 'base64').toString('utf8') : undefined;
    if (basic?.includes(':')) {
      const i = basic.indexOf(':');
      clientId = decodeURIComponent(basic.slice(0, i));
      clientSecret = decodeURIComponent(basic.slice(i + 1));
    }
    try {
      authLimiter.check(`oauth:${req.ip}`);
      return issueToken({ grantType: b.grant_type, clientId, clientSecret, scope: b.scope }, req.ip);
    } catch (e) {
      if (e instanceof OAuthError) return reply.status(e.status).send({ error: e.oauthError, error_description: e.message });
      if (e instanceof HttpError && e.status === 429) return reply.status(429).header('Retry-After', '60').send({ error: 'rate_limited' });
      throw e;
    }
  });

  // --- podsumowanie pacjenta w układzie sekcji IPS (bez deklaracji zgodności z profilem IPS) -----------------------
  app.get('/fhir/R4/Patient/:id/$summary', async (req, reply) => {
    const c = caller(req);
    const { id } = req.params as { id: string };
    if (c.kind === 'user' && !(isStaff(c.auth.user) && c.auth.user.roles.includes('practitioner'))) throw forbidden('resource_type_not_allowed');
    if (!canRead(c, 'Patient')) throw forbidden('resource_type_not_allowed');
    const patient = await fhir().readOptional<Patient>('Patient', id);
    if (!patient) throw notFound();
    const ref = `Patient/${id}`;
    const may = (t: ResourceType) => c.kind === 'user' || partnerCanRead(c.partner, t);
    const safe = async <T extends Resource>(t: ResourceType, params: SearchParams): Promise<T[]> => (may(t) ? ((await fhir().search(t, { ...params, _count: '100' }).catch(() => [])) as T[]) : []);
    const LOINC_SYS = 'http://loinc.org';
    const parts: { title: string; code: string; display: string; items: Resource[] }[] = [
      { title: 'Problemy zdrowotne', code: '11450-4', display: 'Problem list - Reported', items: await safe('Condition', { subject: ref }) },
      { title: 'Leki', code: '10160-0', display: 'History of Medication use Narrative', items: await safe('MedicationStatement', { subject: ref }) },
      { title: 'Alergie i nietolerancje', code: '48765-2', display: 'Allergies and adverse reactions Document', items: await safe('AllergyIntolerance', { patient: ref }) },
      { title: 'Szczepienia', code: '11369-6', display: 'History of Immunization Narrative', items: await safe('Immunization', { patient: ref }) },
    ];
    const reports = (await safe<DiagnosticReport>('DiagnosticReport', { subject: ref })).sort((a, b) => (b.effectiveDateTime ?? '').localeCompare(a.effectiveDateTime ?? '')).slice(0, 10);
    const obsIds = reports.flatMap((r) => (r.result ?? []).map((x) => x.reference?.split('/')[1] ?? '')).filter(Boolean);
    const obs = may('Observation') && obsIds.length ? await fhir().search('Observation', { _id: obsIds.join(','), _count: '500' }).catch(() => []) : [];
    parts.push({ title: 'Wyniki badań', code: '30954-2', display: 'Relevant diagnostic tests/laboratory data Narrative', items: [...reports, ...obs] });
    const composition: Composition = {
      resourceType: 'Composition',
      id: newId(),
      status: 'final',
      type: { coding: [{ system: LOINC_SYS, code: '60591-5', display: 'Patient summary Document' }] },
      subject: { reference: ref },
      date: nowIso(),
      author: [{ display: 'Eternal (zestawienie automatyczne z dokumentacji placówki)' }],
      title: 'Podsumowanie pacjenta',
      confidentiality: 'R',
      section: parts.map((p) => ({
        title: p.title,
        code: { coding: [{ system: LOINC_SYS, code: p.code, display: p.display }] },
        entry: p.items.length ? p.items.map((r) => ({ reference: `${r.resourceType}/${r.id}` })) : undefined,
        emptyReason: p.items.length ? undefined : { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/list-empty-reason', code: 'unavailable' }] },
      })),
    };
    const all: Resource[] = [composition, patient, ...parts.flatMap((p) => p.items)];
    const doc: Bundle = {
      resourceType: 'Bundle',
      id: newId(),
      type: 'document',
      timestamp: nowIso(),
      identifier: { system: 'urn:ietf:rfc:3986', value: `urn:uuid:${composition.id}` },
      entry: all.map((r) => ({ fullUrl: `${config.publicUrl}/fhir/R4/${r.resourceType}/${r.id}`, resource: r })),
    };
    const actor = c.kind === 'partner' ? partnerActor(c.partner, req.ip) : actorOf(req);
    audit(actor, { action: 'R', subtype: 'fhir-summary', entityRef: ref, patientRef: ref, detail: { entries: all.length, api: c.kind === 'partner' ? c.partner.client.clientId : undefined } });
    return send(reply, doc);
  });

  app.get('/fhir/R4/:type', async (req, reply) => {
    const c = caller(req);
    const { type } = req.params as { type: ResourceType };
    if (!canRead(c, type)) throw forbidden('resource_type_not_allowed');
    if (c.kind === 'partner') {
      const raw = (req.query ?? {}) as SearchParams;
      const q: SearchParams = Object.fromEntries(Object.entries(raw).filter(([k]) => !k.startsWith('_include') && !k.startsWith('_revinclude')));
      const results = await fhir().search(type, q);
      audit(partnerActor(c.partner, req.ip), { action: 'R', subtype: 'fhir-search', entityRef: type, patientRef: typeof q.subject === 'string' ? q.subject : typeof q.patient === 'string' ? q.patient : undefined, detail: { count: results.length, api: c.partner.client.clientId } });
      return send(reply, bundle(req, results));
    }
    const auth = c.auth;
    const raw = (req.query ?? {}) as SearchParams;
    const q: SearchParams = Object.fromEntries(Object.entries(raw).filter(([k]) => !k.startsWith('_include') && !k.startsWith('_revinclude')));
    if (type === 'AuditEvent') {
      const rows = listAudit({ limit: Number(q._count ?? 100), patientRef: typeof q.patient === 'string' ? q.patient : undefined });
      return send(reply, bundle(req, rows.map(toAuditEvent)));
    }
    let results: Resource[];
    if (!isStaff(auth.user)) {
      const patientRef = auth.user.fhir_ref ?? '';
      if ((type === 'DiagnosticReport' || type === 'DocumentReference') && !(await patientCanViewRecords(patientRef)).allowed) {
        return send(reply, bundle(req, []));
      }
      const forced = compartmentParams(type, patientRef);
      results = await fhir().search(type, { ...q, ...(forced ?? {}) });
      results = results.filter((r) => inCompartment(r, patientRef));
    } else {
      results = await fhir().search(type, q);
    }
    audit(actorOf(req), { action: 'R', subtype: 'fhir-search', entityRef: type, patientRef: auth.user.fhir_ref?.startsWith('Patient/') ? auth.user.fhir_ref : undefined, detail: { count: results.length } });
    return send(reply, bundle(req, results));
  });

  app.get('/fhir/R4/:type/:id', async (req, reply) => {
    const c = caller(req);
    const { type, id } = req.params as { type: ResourceType; id: string };
    if (!canRead(c, type) || type === 'AuditEvent') throw forbidden('resource_type_not_allowed');
    const r = await fhir().readOptional(type, id);
    if (!r) throw notFound();
    if (c.kind === 'partner') {
      const subject = (r as { subject?: { reference?: string }; patient?: { reference?: string } }).subject?.reference ?? (r as { patient?: { reference?: string } }).patient?.reference;
      audit(partnerActor(c.partner, req.ip), { action: 'R', subtype: 'fhir-read', entityRef: `${type}/${id}`, patientRef: type === 'Patient' ? `Patient/${id}` : subject, detail: { api: c.partner.client.clientId } });
      return send(reply, r);
    }
    const auth = c.auth;
    if (!isStaff(auth.user)) {
      const patientRef = auth.user.fhir_ref ?? '';
      if (!inCompartment(r, patientRef)) throw notFound();
      if ((type === 'DiagnosticReport' || type === 'DocumentReference') && !(await patientCanViewRecords(patientRef)).allowed) throw notFound();
    }
    const subject = (r as { subject?: { reference?: string } }).subject?.reference;
    audit(actorOf(req), { action: 'R', subtype: 'fhir-read', entityRef: `${type}/${id}`, patientRef: type === 'Patient' ? `Patient/${id}` : subject });
    return send(reply, r);
  });
}
