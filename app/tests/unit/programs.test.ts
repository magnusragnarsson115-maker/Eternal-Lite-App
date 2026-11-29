import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../../server/auth/passwords.js';
import { findUserByFhirRef, updateUser } from '../../server/auth/users.js';
import { config } from '../../server/config.js';
import { CLINIC_PROFILES } from '../../server/content/clinicProfiles.js';
import { PROGRAM_TEMPLATES, programHash } from '../../server/content/monitoringPrograms.js';
import { getDb } from '../../server/db.js';
import { LAB_TESTS } from '../../server/labs/dictionary.js';
import { addDays, localDate } from '../../server/lib/time.js';
import { addMonths, dueState, runProgramReminderSweep } from '../../server/services/programs.js';
import { setConsent } from '../../server/services/consents.js';
import { Client } from './client.js';
import { orgFixture } from './fixture.js';
import { system } from './helpers.js';

/**
 * Programy monitorowania (D14): szablon jest projektem, lekarz zatwierdza treść (skrót), zmiana treści unieważnia
 * zatwierdzenie, terminy liczone z dat wyników z różnych laboratoriów po LOINC, bez oceny wartości.
 */

const PW = 'Program-Badan-2026';
const today = () => localDate(new Date(), config.clinic.timezone);

describe('Programy — szablony i daty', () => {
  it('każdy kod LOINC w szablonach jest w słowniku badań; profile wskazują istniejące szablony', () => {
    const known = new Set(LAB_TESTS.map((t) => t.loinc));
    for (const p of PROGRAM_TEMPLATES) for (const t of p.tests) for (const c of t.loinc) expect(known.has(c), `${p.id}/${t.key}/${c}`).toBe(true);
    const ids = new Set(PROGRAM_TEMPLATES.map((p) => p.id));
    for (const p of CLINIC_PROFILES) for (const id of p.programs ?? []) expect(ids.has(id), `${p.id}→${id}`).toBe(true);
    for (const id of ['endokrynologia', 'longevity', 'sport']) expect(CLINIC_PROFILES.some((p) => p.id === id)).toBe(true);
  });

  it('teksty szablonów nie oceniają zdrowia (bez „ryzyka”, „wieku biologicznego” jako wyniku, „normy”)', () => {
    const text = JSON.stringify(PROGRAM_TEMPLATES).toLowerCase();
    expect(text).not.toMatch(/nieprawidłow|niepokoj|ryzyko (wysokie|niskie)|w normie|optymaln/);
  });

  it('dodawanie miesięcy (koniec miesiąca) i stan terminu', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28');
    expect(dueState('2026-11-01', '2026-11-28')).toBe('po-terminie');
    expect(dueState('2026-12-20', '2026-11-28')).toBe('wkrotce');
    expect(dueState('2027-03-01', '2026-11-28')).toBe('w-terminie');
  });

  it('skrót treści zależy od listy, odstępów i kontroli, nie od kolejności kodów', () => {
    const base = { name: 'P', consultMonths: 6, tests: [{ key: 'a', name: 'TSH', loinc: ['3016-3'], intervalMonths: 6 }] };
    expect(programHash(base)).toBe(programHash({ ...base, tests: [{ ...base.tests[0], key: 'x' }] }));
    expect(programHash(base)).not.toBe(programHash({ ...base, consultMonths: 3 }));
    expect(programHash(base)).not.toBe(programHash({ ...base, tests: [{ ...base.tests[0], intervalMonths: 3 }] }));
  });
});

describe('Programy monitorowania — API', () => {
  let fx: Awaited<ReturnType<typeof orgFixture>>;
  let pt: Client;
  let programId = '';
  let enrollmentId = '';
  const pid = () => fx.patient.patient.id!;

  beforeAll(async () => {
    fx = await orgFixture({ patientAccount: true });
    const user = findUserByFhirRef(fx.patient.ref)!;
    updateUser(user.id, { password_hash: await hashPassword(PW) });
    pt = new Client(fx.app);
    await pt.req('POST', '/api/auth/login', { email: user.email, password: PW });
  });
  afterAll(async () => {
    await fx?.app.close();
  });

  it('profil „Endokrynologia” dodaje projekty programów z szablonów (bez zatwierdzenia)', async () => {
    const list = (await fx.clients.admin.req('GET', '/api/admin/clinic-profiles')).json.items;
    const endo = list.find((p: { id: string }) => p.id === 'endokrynologia');
    expect(endo.changes.programs).toEqual(['Monitorowanie tarczycy', 'Monitorowanie metaboliczne', 'Kontrola hormonalna mężczyzn']);
    expect(endo.changes.modules.map((m: { id: string }) => m.id)).not.toContain('monitoring-programs'); // moduł domyślnie włączony
    const r = await fx.clients.admin.req('POST', '/api/admin/clinic-profiles/endokrynologia/apply');
    expect(r.status, JSON.stringify(r.json)).toBe(200);
    expect(r.json.changes.programs).toEqual([]);
    const programs = (await fx.clients.doctor.req('GET', '/api/staff/programs')).json.items;
    expect(programs).toHaveLength(3);
    expect(programs.every((p: { status: string }) => p.status === 'projekt')).toBe(true);
    // ponowne zastosowanie nie dubluje
    await fx.clients.admin.req('POST', '/api/admin/clinic-profiles/endokrynologia/apply');
    expect((await fx.clients.doctor.req('GET', '/api/staff/programs')).json.items).toHaveLength(3);
    // druga placówka nie widzi programów
    expect((await fx.clients.other.req('GET', '/api/staff/programs')).json.items).toHaveLength(0);
  });

  it('zatwierdza tylko lekarz; poza trybem pokazowym wymagany PWZ; projekt nie przyjmuje pacjentów', async () => {
    const created = await fx.clients.doctor.req('POST', '/api/staff/programs', { templateId: 'tarczyca' });
    expect(created.status).toBe(200);
    programId = created.json.id;
    expect(created.json.tests.map((t: { name: string }) => t.name)).toContain('TSH');
    expect((await fx.clients.reception.req('POST', `/api/staff/programs/${programId}/approve`)).status).toBe(403);
    expect((await fx.clients.reception.req('POST', `/api/staff/patients/${pid()}/programs`, { programId })).json.error).toBe('program_not_approved');
    const demo = config.demoMode;
    (config as { demoMode: boolean }).demoMode = false;
    try {
      expect((await fx.clients.doctor.req('POST', `/api/staff/programs/${programId}/approve`)).json.error).toBe('pwz_required');
      const prBody = { given: 'Jan', family: 'Testowy', prefix: 'lek.', serviceIds: [], locationIds: [], active: true, profession: 'lekarz', npwz: '1234567' };
      expect((await fx.clients.admin.req('PUT', `/api/admin/practitioners/${fx.ctx.doctor.id}`, prBody)).status).toBe(200);
      const ok = await fx.clients.doctor.req('POST', `/api/staff/programs/${programId}/approve`);
      expect(ok.json.status).toBe('zatwierdzony');
      expect(ok.json.approval).toMatchObject({ pwz: '1234567', current: true });
    } finally {
      (config as { demoMode: boolean }).demoMode = demo;
    }
  });

  it('zmiana listy badań unieważnia zatwierdzenie; powrót do zatwierdzonej treści je przywraca', async () => {
    const p = (await fx.clients.doctor.req('GET', `/api/staff/programs/${programId}`)).json;
    const changed = await fx.clients.doctor.req('PUT', `/api/staff/programs/${programId}`, { tests: p.tests.map((t: { intervalMonths: number }, i: number) => (i === 0 ? { ...t, intervalMonths: 3 } : t)) });
    expect(changed.json.status).toBe('projekt');
    expect(changed.json.approval.current).toBe(false);
    const back = await fx.clients.doctor.req('PUT', `/api/staff/programs/${programId}`, { tests: p.tests });
    expect(back.json.status).toBe('zatwierdzony');
    expect((await fx.clients.doctor.req('PUT', `/api/staff/programs/${programId}`, { tests: [{ name: 'X', loinc: ['abc'], intervalMonths: 6 }] })).json.error).toBe('invalid_loinc');
  });

  it('terminy z dat wyników z dwóch laboratoriów (po LOINC), bez wartości; lista zaległości dla rejestracji', async () => {
    const at = (days: number) => `${addDays(today(), -days)}T07:30:00Z`;
    // TSH 8 mies. temu (laboratorium A) i 2 mies. temu (laboratorium B) — liczy się nowszy; FT4 tylko 8 mies. temu
    for (const [days, lab, obs] of [
      [240, 'Laboratorium A (fikcyjne)', [{ loinc: '3016-3', name: 'TSH', value: '2.1', unit: 'mIU/L' }, { loinc: '3024-7', name: 'FT4', value: '1.2', unit: 'ng/dL' }]],
      [60, 'Laboratorium B (fikcyjne)', [{ loinc: '3016-3', name: 'TSH', value: '1.8', unit: 'uIU/mL' }]],
    ] as const) {
      const r = await fx.clients.doctor.req('POST', '/api/staff/reports', { patientId: pid(), title: 'Tarczyca', category: 'LAB', effective: at(days), laboratory: lab, observations: obs, share: true });
      expect(r.status, JSON.stringify(r.json)).toBe(200);
    }
    const enr = await fx.clients.reception.req('POST', `/api/staff/patients/${pid()}/programs`, { programId, startOn: addDays(today(), -250) });
    expect(enr.status, JSON.stringify(enr.json)).toBe(200);
    enrollmentId = enr.json.id;
    expect((await fx.clients.reception.req('POST', `/api/staff/patients/${pid()}/programs`, { programId })).json.error).toBe('already_enrolled');
    const tsh = enr.json.tests.find((t: { name: string }) => t.name === 'TSH');
    expect(tsh).toMatchObject({ lastDate: addDays(today(), -60), laboratory: 'Laboratorium B (fikcyjne)', state: 'w-terminie' });
    expect(tsh.due).toBe(addMonths(addDays(today(), -60), 6));
    expect(JSON.stringify(enr.json)).not.toMatch(/"value"|1\.8|2\.1/);
    const ft4 = enr.json.tests.find((t: { name: string }) => t.name === 'FT4');
    expect(ft4.state).toBe('po-terminie');
    const atpo = enr.json.tests.find((t: { name: string }) => t.name === 'Przeciwciała anty-TPO');
    expect(atpo.lastDate).toBeUndefined();
    expect(enr.json.consult).toMatchObject({ months: 6 });
    const wl = await fx.clients.reception.req('GET', '/api/staff/program-worklist?state=po-terminie');
    expect(wl.json.items).toHaveLength(1);
    expect(wl.json.items[0].counts.overdue).toBeGreaterThan(0);
    expect(wl.json.items[0].patientName).toBeTruthy();
    // archiwizacja programu z pacjentami — odmowa
    expect((await fx.clients.doctor.req('POST', `/api/staff/programs/${programId}/archive`)).json.error).toBe('program_has_patients');
    // dziennik dostępu
    const n = Number((getDb().prepare("SELECT COUNT(*) AS n FROM audit_log WHERE subtype = 'program-worklist'").get() as { n: number }).n);
    expect(n).toBeGreaterThan(0);
  });

  it('pacjent widzi „Moje programy”; przypomnienie bez danych o zdrowiu w push, najwyżej raz na 14 dni', async () => {
    const mine = await pt.req('GET', '/api/me/programs');
    expect(mine.status).toBe(200);
    expect(mine.json.items).toHaveLength(1);
    // bez zgody na wyniki online pacjent nie widzi wyników placówki — także ich dat
    expect(mine.json.items[0].tests.find((t: { name: string }) => t.name === 'TSH').lastDate).toBeUndefined();
    await setConsent(system, fx.patient.ref, 'results-online', true);
    const seen = await pt.req('GET', '/api/me/programs');
    expect(seen.json.items[0].tests.find((t: { name: string }) => t.name === 'TSH')).toMatchObject({ lastDate: addDays(today(), -60), laboratory: 'Laboratorium B (fikcyjne)' });
    const sent = await runProgramReminderSweep();
    expect(sent).toBeGreaterThan(0);
    expect(await runProgramReminderSweep()).toBe(0);
    const user = findUserByFhirRef(fx.patient.ref)!;
    const notes = getDb().prepare("SELECT * FROM notification WHERE user_id = ? AND kind = 'care-plan' ORDER BY created_at DESC").all(user.id) as { title: string; body: string }[];
    expect(notes.length).toBeGreaterThan(0);
    expect(JSON.stringify(notes)).not.toMatch(/TSH|tarczyc|anty-TPO/i);
    const outbound = getDb().prepare('SELECT subject, body FROM outbox WHERE user_id = ?').all(user.id) as Record<string, unknown>[];
    expect(JSON.stringify(outbound)).not.toMatch(/TSH|tarczyc|anty-TPO|program/i);
    // zakończenie udziału
    expect((await fx.clients.reception.req('POST', `/api/staff/program-enrollments/${enrollmentId}/end`)).status).toBe(200);
    expect((await pt.req('GET', '/api/me/programs')).json.items).toHaveLength(0);
  });
});
