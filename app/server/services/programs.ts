import type { DiagnosticReport, Observation, Patient } from '@medplum/fhirtypes';
import { audit, type AuditActor } from '../audit.js';
import type { AppUser } from '../auth/users.js';
import { config } from '../config.js';
import { PHYSICIAN_PROFESSIONS } from '../content/clinicProfiles.js';
import { PROGRAM_TEMPLATES, programHash, programTemplate, type ProgramTest } from '../content/monitoringPrograms.js';
import { getDb } from '../db.js';
import { LOINC, TRUST, ETERNAL } from '../fhir/constants.js';
import { fhir, fhirSystem } from '../fhir/index.js';
import { idFromRef } from '../fhir/repository.js';
import { addDays, localDate } from '../lib/time.js';
import { badRequest, conflict, forbidden, newId, notFound, nowIso } from '../lib/util.js';
import { moduleEnabled } from '../modules.js';
import { ORG_TAG_SYSTEM, runInScope, vaultOrgId } from '../tenancy.js';
import { getClinicSettings, listPractitioners } from './directory.js';
import { activeGrantsFor, grantAllows } from './grants.js';
import { isJournal } from './journal.js';
import { notifyPatient } from './notifications.js';
import { patientOrgIds } from './orgs.js';
import { labName, patientLabFacts } from './patientData.js';
import { listPatientAppointments } from './scheduling.js';

/**
 * Programy monitorowania: cykliczne badania i wizyty kontrolne, które ustala i zatwierdza lekarz placówki
 * (szablony w content/monitoringPrograms.ts są tylko projektami).
 *
 * Granica (COMPLIANCE §1): aplikacja liczy TERMINY z dat wyników — z dowolnego laboratorium, po kodzie LOINC —
 * i przypomina o nich. Nie ocenia wartości, nie dobiera badań do pacjenta, nie proponuje leczenia. Liczą się wyniki
 * potwierdzone (zapisane przez placówkę albo przez pacjenta po sprawdzeniu), nie odczyty maszynowe.
 */

export type ProgramStatus = 'projekt' | 'zatwierdzony' | 'archiwalny';
export type EnrollmentStatus = 'aktywny' | 'zakonczony';
/** Stan terminu (administracyjny, nie kliniczny): po terminie, w ciągu 30 dni, później. */
export type DueState = 'po-terminie' | 'wkrotce' | 'w-terminie';
export const SOON_DAYS = 30;
export const REMINDER_EVERY_DAYS = 14;

interface ProgramRow {
  id: string;
  org_id: string;
  template_id: string | null;
  template_version: string | null;
  name: string;
  consult_months: number | null;
  tests: string;
  note: string | null;
  status: ProgramStatus;
  content_hash: string;
  approved_hash: string | null;
  approved_by: string | null;
  approved_name: string | null;
  approved_pwz: string | null;
  approved_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

interface EnrollmentRow {
  id: string;
  org_id: string;
  program_id: string;
  patient_ref: string;
  start_on: string;
  status: EnrollmentStatus;
  note: string | null;
  enrolled_by: string | null;
  ended_at: string | null;
  ended_by: string | null;
  last_reminded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProgramView {
  id: string;
  templateId?: string;
  templateVersion?: string;
  name: string;
  consultMonths?: number;
  tests: ProgramTest[];
  note?: string;
  status: ProgramStatus;
  contentHash: string;
  approval?: { by: string; pwz?: string; at: string; current: boolean };
  enrolled: number;
  createdAt: string;
  updatedAt: string;
}

export interface TestStatus {
  key: string;
  name: string;
  loinc: string[];
  intervalMonths: number;
  lastDate?: string;
  laboratory?: string;
  due: string;
  state: DueState;
}

export interface EnrollmentView {
  id: string;
  orgId: string;
  clinicName: string;
  programId: string;
  programName: string;
  programNote?: string;
  approvedBy?: string;
  patientId: string;
  patientName?: string;
  startOn: string;
  status: EnrollmentStatus;
  note?: string;
  tests: TestStatus[];
  consult?: { months: number; lastVisit?: string; nextBooked?: string; due: string; state: DueState };
  counts: { overdue: number; soon: number; missingResult: number };
  nextDue?: string;
  endedAt?: string;
}

const today = () => localDate(new Date(), config.clinic.timezone);

export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}

export function dueState(due: string, day: string): DueState {
  if (due < day) return 'po-terminie';
  if (due <= addDays(day, SOON_DAYS)) return 'wkrotce';
  return 'w-terminie';
}

// --- programy (szablony → projekt → zatwierdzenie) -----------------------------------------------------------------

function cleanTests(tests: ProgramTest[]): ProgramTest[] {
  if (!tests.length) throw badRequest('tests_required');
  if (tests.length > 40) throw badRequest('too_many_tests');
  const keys = new Set<string>();
  return tests.map((t, i) => {
    const name = t.name.trim();
    if (!name) throw badRequest('test_name_required');
    const loinc = [...new Set(t.loinc.map((c) => c.trim()).filter(Boolean))];
    if (!loinc.length || loinc.some((c) => !/^\d{1,7}-\d$/.test(c))) throw badRequest('invalid_loinc');
    if (!Number.isInteger(t.intervalMonths) || t.intervalMonths < 1 || t.intervalMonths > 120) throw badRequest('invalid_interval');
    let key = (t.key || `t${i + 1}`).trim().slice(0, 40);
    while (keys.has(key)) key = `${key}-${i + 1}`;
    keys.add(key);
    return { key, name, loinc, intervalMonths: t.intervalMonths };
  });
}

function programRow(orgId: string, id: string): ProgramRow {
  const r = getDb().prepare('SELECT * FROM monitoring_program WHERE id = ? AND org_id = ?').get(id, orgId) as ProgramRow | undefined;
  if (!r) throw notFound('program_not_found');
  return r;
}

function toProgramView(r: ProgramRow): ProgramView {
  const enrolled = Number((getDb().prepare("SELECT COUNT(*) AS n FROM program_enrollment WHERE program_id = ? AND status = 'aktywny'").get(r.id) as { n: number }).n);
  return {
    id: r.id,
    templateId: r.template_id ?? undefined,
    templateVersion: r.template_version ?? undefined,
    name: r.name,
    consultMonths: r.consult_months ?? undefined,
    tests: JSON.parse(r.tests) as ProgramTest[],
    note: r.note ?? undefined,
    status: r.status,
    contentHash: r.content_hash,
    approval: r.approved_at && r.approved_name ? { by: r.approved_name, pwz: r.approved_pwz ?? undefined, at: r.approved_at, current: r.approved_hash === r.content_hash } : undefined,
    enrolled,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function listTemplates() {
  return PROGRAM_TEMPLATES.map((p) => ({ id: p.id, version: p.version, name: p.name, forWhom: p.forWhom, consultMonths: p.consultMonths, tests: p.tests, note: p.note }));
}

export function listPrograms(orgId: string, opts: { includeArchived?: boolean } = {}): ProgramView[] {
  const rows = getDb()
    .prepare(`SELECT * FROM monitoring_program WHERE org_id = ? ${opts.includeArchived ? '' : "AND status != 'archiwalny'"} ORDER BY status = 'zatwierdzony' DESC, name`)
    .all(orgId) as unknown as ProgramRow[];
  return rows.map(toProgramView);
}

export function getProgram(orgId: string, id: string): ProgramView {
  return toProgramView(programRow(orgId, id));
}

export function createProgram(
  actor: AuditActor,
  user: Pick<AppUser, 'id'> | undefined,
  orgId: string,
  input: { templateId?: string; name?: string; consultMonths?: number | null; tests?: ProgramTest[]; note?: string },
): ProgramView {
  const tpl = input.templateId ? programTemplate(input.templateId) : undefined;
  if (input.templateId && !tpl) throw notFound('template_not_found');
  const name = (input.name ?? tpl?.name ?? '').trim();
  if (!name) throw badRequest('name_required');
  const tests = cleanTests(input.tests ?? tpl?.tests ?? []);
  const consultMonths = input.consultMonths === undefined ? (tpl?.consultMonths ?? null) : input.consultMonths;
  if (consultMonths !== null && (!Number.isInteger(consultMonths) || consultMonths < 1 || consultMonths > 60)) throw badRequest('invalid_interval');
  const id = newId();
  const now = nowIso();
  const hash = programHash({ name, consultMonths, tests });
  getDb()
    .prepare(
      `INSERT INTO monitoring_program (id, org_id, template_id, template_version, name, consult_months, tests, note, status, content_hash, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'projekt', ?, ?, ?, ?)`,
    )
    .run(id, orgId, tpl?.id ?? null, tpl?.version ?? null, name, consultMonths, JSON.stringify(tests), (input.note ?? tpl?.note ?? '').trim() || null, hash, user?.id ?? null, now, now);
  audit(actor, { action: 'C', subtype: 'program-create', detail: { id, template: tpl?.id, tests: tests.length } });
  return getProgram(orgId, id);
}

/** Zmiana treści unieważnia zatwierdzenie (zatwierdzenie dotyczy skrótu treści) — program wraca do projektu. */
export function updateProgram(actor: AuditActor, orgId: string, id: string, patch: { name?: string; consultMonths?: number | null; tests?: ProgramTest[]; note?: string | null }): ProgramView {
  const r = programRow(orgId, id);
  if (r.status === 'archiwalny') throw conflict('program_archived');
  const name = patch.name !== undefined ? patch.name.trim() : r.name;
  if (!name) throw badRequest('name_required');
  const tests = patch.tests ? cleanTests(patch.tests) : (JSON.parse(r.tests) as ProgramTest[]);
  const consultMonths = patch.consultMonths !== undefined ? patch.consultMonths : r.consult_months;
  if (consultMonths !== null && (!Number.isInteger(consultMonths) || consultMonths < 1 || consultMonths > 60)) throw badRequest('invalid_interval');
  const hash = programHash({ name, consultMonths, tests });
  const status: ProgramStatus = hash === r.approved_hash ? 'zatwierdzony' : 'projekt';
  getDb()
    .prepare('UPDATE monitoring_program SET name = ?, consult_months = ?, tests = ?, note = ?, content_hash = ?, status = ?, updated_at = ? WHERE id = ?')
    .run(name, consultMonths, JSON.stringify(tests), patch.note === undefined ? r.note : patch.note?.trim() || null, hash, status, nowIso(), id);
  audit(actor, { action: 'U', subtype: 'program-update', detail: { id, approvalKept: status === 'zatwierdzony', tests: tests.length } });
  return getProgram(orgId, id);
}

async function physicianOf(user: AppUser, orgId: string) {
  const prId = user.fhir_ref?.startsWith('Practitioner/') ? user.fhir_ref.split('/')[1] : undefined;
  const pr = prId ? (await runInScope({ orgId }, () => listPractitioners(true))).find((p) => p.id === prId) : undefined;
  if (!pr) throw forbidden('practitioner_required');
  if (pr.profession && !PHYSICIAN_PROFESSIONS.includes(pr.profession)) throw forbidden('physician_required');
  // poza trybem pokazowym zatwierdzenie wymaga numeru PWZ w profilu lekarza (dane pokazowe nie mają numerów PWZ)
  if (!pr.npwz && !config.demoMode) throw forbidden('pwz_required');
  return pr;
}

export async function canApprove(user: AppUser, orgId: string): Promise<boolean> {
  return physicianOf(user, orgId).then(
    () => true,
    () => false,
  );
}

export async function approveProgram(actor: AuditActor, user: AppUser, orgId: string, id: string): Promise<ProgramView> {
  const r = programRow(orgId, id);
  if (r.status === 'archiwalny') throw conflict('program_archived');
  const pr = await physicianOf(user, orgId);
  const now = nowIso();
  getDb()
    .prepare("UPDATE monitoring_program SET status = 'zatwierdzony', approved_hash = content_hash, approved_by = ?, approved_name = ?, approved_pwz = ?, approved_at = ?, updated_at = ? WHERE id = ?")
    .run(user.id, pr.name, pr.npwz ?? null, now, now, id);
  audit(actor, { action: 'U', subtype: 'program-approve', detail: { id, hash: r.content_hash, pwz: pr.npwz ? 'yes' : 'demo' } });
  return getProgram(orgId, id);
}

export function archiveProgram(actor: AuditActor, orgId: string, id: string): ProgramView {
  programRow(orgId, id);
  const active = Number((getDb().prepare("SELECT COUNT(*) AS n FROM program_enrollment WHERE program_id = ? AND status = 'aktywny'").get(id) as { n: number }).n);
  if (active) throw conflict('program_has_patients');
  getDb().prepare("UPDATE monitoring_program SET status = 'archiwalny', updated_at = ? WHERE id = ?").run(nowIso(), id);
  audit(actor, { action: 'U', subtype: 'program-archive', detail: { id } });
  return getProgram(orgId, id);
}

/** Profil placówki dodaje projekty programów ze swoich szablonów (bez zatwierdzenia — zatwierdza lekarz). */
export function ensureTemplatePrograms(actor: AuditActor, orgId: string, templateIds: string[]): string[] {
  const have = new Set((getDb().prepare('SELECT template_id FROM monitoring_program WHERE org_id = ? AND template_id IS NOT NULL').all(orgId) as { template_id: string }[]).map((r) => r.template_id));
  const created: string[] = [];
  for (const t of templateIds) {
    if (have.has(t) || !programTemplate(t)) continue;
    createProgram(actor, undefined, orgId, { templateId: t });
    created.push(programTemplate(t)?.name ?? t);
  }
  return created;
}

export function missingTemplatePrograms(orgId: string | undefined, templateIds: string[]): string[] {
  if (!orgId) return templateIds.map((t) => programTemplate(t)?.name ?? t);
  const have = new Set((getDb().prepare('SELECT template_id FROM monitoring_program WHERE org_id = ? AND template_id IS NOT NULL').all(orgId) as { template_id: string }[]).map((r) => r.template_id));
  return templateIds.filter((t) => !have.has(t) && programTemplate(t)).map((t) => programTemplate(t)?.name ?? t);
}

// --- daty wyników (bez wartości) -----------------------------------------------------------------------------------

interface LabDate {
  loinc: string;
  date: string;
  laboratory?: string;
}

function confirmedObs(o: Observation): boolean {
  if (['entered-in-error', 'cancelled', 'preliminary'].includes(o.status)) return false;
  return o.meta?.tag?.find((t) => t.system === ETERNAL.trust)?.code !== TRUST.machineUnconfirmed.code;
}

/** Placówka: wyniki wprowadzone przez placówkę + wyniki z sejfu pacjenta w zakresie jego udostępnienia. */
async function staffLabDates(orgId: string, patientRef: string, practitionerRef?: string): Promise<LabDate[]> {
  return runInScope({ orgId }, async () => {
    const out: LabDate[] = [];
    const reports = await fhir().search<DiagnosticReport>('DiagnosticReport', { subject: patientRef, _count: '300' });
    const byObs = new Map<string, DiagnosticReport>();
    for (const r of reports) for (const x of r.result ?? []) if (x.reference) byObs.set(idFromRef(x.reference), r);
    const obs = byObs.size ? await fhir().search<Observation>('Observation', { _id: [...byObs.keys()].join(','), _count: '1000' }) : [];
    for (const o of obs) {
      const code = o.code.coding?.find((c) => c.system === LOINC)?.code;
      const rep = byObs.get(o.id ?? '');
      const date = (o.effectiveDateTime ?? rep?.effectiveDateTime ?? '').slice(0, 10);
      if (code && date && confirmedObs(o)) out.push({ loinc: code, date, laboratory: labName(rep?.performer) });
    }
    const grants = activeGrantsFor(orgId, patientRef, practitionerRef);
    if (grants.length) {
      const vault = await fhirSystem().search<Observation>('Observation', { subject: patientRef, _tag: `${ORG_TAG_SYSTEM}|${vaultOrgId(patientRef)}`, _count: '1000' });
      for (const o of vault) {
        if (isJournal(o) || o.category?.some((c) => c.coding?.some((cd) => cd.code === 'activity' || cd.code === 'vital-signs'))) continue;
        if (!grantAllows(grants, o.derivedFrom?.[0]?.reference ?? '', 'result')) continue;
        const code = o.code.coding?.find((c) => c.system === LOINC)?.code;
        const date = (o.effectiveDateTime ?? '').slice(0, 10);
        if (code && date && confirmedObs(o)) out.push({ loinc: code, date, laboratory: labName(o.performer) });
      }
    }
    return out;
  });
}

/** Pacjent: to, co widzi w aplikacji (własne wyniki + wyniki placówki udostępnione pacjentowi). */
async function patientLabDates(patientRef: string): Promise<LabDate[]> {
  return (await patientLabFacts(patientRef))
    .filter((f) => f.loinc && f.date && f.status !== 'preliminary' && f.trust !== TRUST.machineUnconfirmed.code)
    .map((f) => ({ loinc: f.loinc as string, date: f.date, laboratory: f.laboratory }));
}

function testStatuses(tests: ProgramTest[], dates: LabDate[], startOn: string, day: string): TestStatus[] {
  return tests.map((t) => {
    const last = dates.filter((d) => t.loinc.includes(d.loinc)).sort((a, b) => b.date.localeCompare(a.date))[0];
    const due = last ? addMonths(last.date, t.intervalMonths) : startOn;
    return { key: t.key, name: t.name, loinc: t.loinc, intervalMonths: t.intervalMonths, lastDate: last?.date, laboratory: last?.laboratory, due, state: dueState(due, day) };
  });
}

async function consultStatus(orgId: string, patientRef: string, months: number, startOn: string, day: string): Promise<EnrollmentView['consult']> {
  const appts = await runInScope({ orgId }, () => listPatientAppointments(patientRef)).catch(() => []);
  const lastVisit = appts
    .filter((a) => a.status === 'fulfilled' && a.start)
    .map((a) => localDate(new Date(a.start), config.clinic.timezone))
    .sort()
    .pop();
  const nextBooked = appts
    .filter((a) => a.status === 'booked' && a.start && Date.parse(a.start) > Date.now())
    .map((a) => a.start)
    .sort()[0];
  const due = lastVisit ? addMonths(lastVisit, months) : startOn;
  return { months, lastVisit, nextBooked, due, state: nextBooked ? 'w-terminie' : dueState(due, day) };
}

async function toEnrollmentView(e: EnrollmentRow, program: ProgramRow, dates: LabDate[], extra: { patientName?: string } = {}): Promise<EnrollmentView> {
  const day = today();
  const tests = testStatuses(JSON.parse(program.tests) as ProgramTest[], dates, e.start_on, day);
  const consult = program.consult_months && e.status === 'aktywny' ? await consultStatus(e.org_id, e.patient_ref, program.consult_months, e.start_on, day) : undefined;
  const all = [...tests.map((t) => t.state), ...(consult ? [consult.state] : [])];
  return {
    id: e.id,
    orgId: e.org_id,
    clinicName: getClinicSettings(e.org_id).name,
    programId: program.id,
    programName: program.name,
    programNote: program.note ?? undefined,
    approvedBy: program.approved_name ?? undefined,
    patientId: e.patient_ref.split('/')[1] ?? '',
    patientName: extra.patientName,
    startOn: e.start_on,
    status: e.status,
    note: e.note ?? undefined,
    tests,
    consult,
    counts: { overdue: all.filter((s) => s === 'po-terminie').length, soon: all.filter((s) => s === 'wkrotce').length, missingResult: tests.filter((t) => !t.lastDate).length },
    nextDue: [...tests.map((t) => t.due), ...(consult && !consult.nextBooked ? [consult.due] : [])].sort()[0],
    endedAt: e.ended_at ?? undefined,
  };
}

function patientDisplay(p: Patient | undefined): string {
  const n = p?.name?.[0];
  return n ? `${(n.given ?? []).join(' ')} ${n.family ?? ''}`.trim() : '—';
}

// --- zapisy pacjentów ----------------------------------------------------------------------------------------------

export async function enrollPatient(
  actor: AuditActor,
  user: AppUser,
  orgId: string,
  input: { patientId: string; programId: string; startOn?: string; note?: string },
): Promise<EnrollmentView> {
  const program = programRow(orgId, input.programId);
  if (program.status !== 'zatwierdzony' || program.approved_hash !== program.content_hash) throw conflict('program_not_approved');
  const patientRef = `Patient/${input.patientId}`;
  const patient = await runInScope({ orgId }, () => fhir().readOptional<Patient>('Patient', input.patientId));
  if (!patient) throw notFound('patient_not_found');
  const dup = getDb().prepare("SELECT 1 FROM program_enrollment WHERE program_id = ? AND patient_ref = ? AND status = 'aktywny'").get(program.id, patientRef);
  if (dup) throw conflict('already_enrolled');
  const startOn = input.startOn ?? today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startOn)) throw badRequest('invalid_date');
  const id = newId();
  const now = nowIso();
  getDb()
    .prepare('INSERT INTO program_enrollment (id, org_id, program_id, patient_ref, start_on, status, note, enrolled_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, orgId, program.id, patientRef, startOn, 'aktywny', input.note?.trim() || null, user.id, now, now);
  audit(actor, { action: 'C', subtype: 'program-enroll', patientRef, detail: { id, program: program.id, hash: program.content_hash } });
  await notifyPatient(patientRef, {
    kind: 'care-plan',
    title: 'Program badań kontrolnych',
    body: `Placówka ${getClinicSettings(orgId).name} dodała Cię do programu badań kontrolnych. Lista badań i terminy są w zakładce „Moje programy”.`,
    link: '/moje-programy',
    pushTitle: 'Eternal',
    pushBody: 'Masz nową informację w aplikacji.',
  });
  const row = getDb().prepare('SELECT * FROM program_enrollment WHERE id = ?').get(id) as unknown as EnrollmentRow;
  return toEnrollmentView(row, program, await staffLabDates(orgId, patientRef, user.fhir_ref ?? undefined), { patientName: patientDisplay(patient) });
}

export function endEnrollment(actor: AuditActor, user: Pick<AppUser, 'id'>, orgId: string, id: string): void {
  const r = getDb().prepare('SELECT * FROM program_enrollment WHERE id = ? AND org_id = ?').get(id, orgId) as EnrollmentRow | undefined;
  if (!r) throw notFound('enrollment_not_found');
  if (r.status !== 'aktywny') return;
  const now = nowIso();
  getDb().prepare("UPDATE program_enrollment SET status = 'zakonczony', ended_at = ?, ended_by = ?, updated_at = ? WHERE id = ?").run(now, user.id, now, id);
  audit(actor, { action: 'U', subtype: 'program-end', patientRef: r.patient_ref, detail: { id } });
}

/** Karta pacjenta: programy pacjenta w tej placówce z terminami (z wyników placówki i udostępnionych przez pacjenta). */
export async function patientProgramsForStaff(actor: AuditActor, user: AppUser, orgId: string, patientId: string): Promise<EnrollmentView[]> {
  const patientRef = `Patient/${patientId}`;
  const rows = getDb().prepare('SELECT * FROM program_enrollment WHERE org_id = ? AND patient_ref = ? ORDER BY status, created_at DESC').all(orgId, patientRef) as unknown as EnrollmentRow[];
  const dates = rows.length ? await staffLabDates(orgId, patientRef, user.fhir_ref ?? undefined) : [];
  const out: EnrollmentView[] = [];
  for (const e of rows) out.push(await toEnrollmentView(e, programRow(orgId, e.program_id), dates));
  audit(actor, { action: 'R', subtype: 'program-patient', patientRef, detail: { enrollments: out.length } });
  return out;
}

/** Lista dla rejestracji i lekarzy: pacjenci w programach z liczbą zaległych i zbliżających się terminów. */
export async function programWorklist(actor: AuditActor, orgId: string, opts: { programId?: string; state?: 'po-terminie' | 'wkrotce' } = {}): Promise<EnrollmentView[]> {
  const rows = getDb()
    .prepare(`SELECT * FROM program_enrollment WHERE org_id = ? AND status = 'aktywny' ${opts.programId ? 'AND program_id = ?' : ''} ORDER BY created_at`)
    .all(...(opts.programId ? [orgId, opts.programId] : [orgId])) as unknown as EnrollmentRow[];
  const programs = new Map<string, ProgramRow>();
  const out: EnrollmentView[] = [];
  for (const e of rows) {
    if (!programs.has(e.program_id)) programs.set(e.program_id, programRow(orgId, e.program_id));
    const patient = await runInScope({ orgId }, () => fhir().readOptional<Patient>('Patient', e.patient_ref.split('/')[1] ?? ''));
    const v = await toEnrollmentView(e, programs.get(e.program_id) as ProgramRow, await staffLabDates(orgId, e.patient_ref), { patientName: patientDisplay(patient) });
    if (opts.state === 'po-terminie' && !v.counts.overdue) continue;
    if (opts.state === 'wkrotce' && !v.counts.soon) continue;
    out.push(v);
  }
  out.sort((a, b) => b.counts.overdue - a.counts.overdue || (a.nextDue ?? '9').localeCompare(b.nextDue ?? '9'));
  audit(actor, { action: 'R', subtype: 'program-worklist', detail: { patients: out.length, state: opts.state } });
  return out;
}

/** Pacjent: programy we wszystkich placówkach, terminy z wyników, które widzi w aplikacji. */
export async function programsForPatient(actor: AuditActor, patientRef: string): Promise<EnrollmentView[]> {
  const orgIds = await patientOrgIds(patientRef);
  const rows = (getDb().prepare("SELECT * FROM program_enrollment WHERE patient_ref = ? AND status = 'aktywny' ORDER BY created_at").all(patientRef) as unknown as EnrollmentRow[]).filter(
    (r) => orgIds.includes(r.org_id) && moduleEnabled('monitoring-programs', { orgId: r.org_id }),
  );
  const dates = rows.length ? await patientLabDates(patientRef) : [];
  const out: EnrollmentView[] = [];
  for (const e of rows) out.push(await toEnrollmentView(e, programRow(e.org_id, e.program_id), dates));
  audit(actor, { action: 'R', subtype: 'program-own', patientRef, detail: { enrollments: out.length } });
  return out;
}

/**
 * Przypomnienia (co godzinę): pacjent w aktywnym programie, któremu termin badania mija w ciągu 14 dni albo minął
 * (nie dawniej niż 90 dni), dostaje przypomnienie najwyżej raz na 14 dni. Treść poza aplikacją bez danych o zdrowiu.
 */
export async function runProgramReminderSweep(now = new Date()): Promise<number> {
  const day = localDate(now, config.clinic.timezone);
  const cutoff = new Date(now.getTime() - REMINDER_EVERY_DAYS * 86_400_000).toISOString();
  const rows = getDb()
    .prepare("SELECT * FROM program_enrollment WHERE status = 'aktywny' AND (last_reminded_at IS NULL OR last_reminded_at < ?)")
    .all(cutoff) as unknown as EnrollmentRow[];
  let sent = 0;
  const byPatient = new Map<string, LabDate[]>();
  for (const e of rows) {
    const program = getDb().prepare('SELECT * FROM monitoring_program WHERE id = ?').get(e.program_id) as ProgramRow | undefined;
    if (!program || program.status === 'archiwalny') continue;
    if (!byPatient.has(e.patient_ref)) byPatient.set(e.patient_ref, await patientLabDates(e.patient_ref).catch(() => []));
    const tests = testStatuses(JSON.parse(program.tests) as ProgramTest[], byPatient.get(e.patient_ref) ?? [], e.start_on, day);
    const soon = addDays(day, REMINDER_EVERY_DAYS);
    const oldest = addDays(day, -90);
    if (!tests.some((t) => t.due <= soon && t.due >= oldest)) continue;
    await notifyPatient(e.patient_ref, {
      kind: 'care-plan',
      title: 'Przypomnienie z programu badań',
      body: 'W Twoim programie badań kontrolnych zbliża się albo minął termin. Lista badań i terminy są w zakładce „Moje programy”.',
      link: '/moje-programy',
      pushTitle: 'Eternal',
      pushBody: 'Masz nowe przypomnienie w aplikacji.',
    });
    getDb().prepare('UPDATE program_enrollment SET last_reminded_at = ? WHERE id = ?').run(now.toISOString(), e.id);
    sent++;
  }
  return sent;
}
