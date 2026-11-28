import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { actorOf, requirePatient, requireStaff } from '../auth/sessions.js';
import { body, IdParams, params, query, zDate, zId } from '../lib/http.js';
import { badRequest } from '../lib/util.js';
import { requireModule } from '../modules.js';
import { staffOrgId } from '../services/orgs.js';
import {
  approveProgram,
  archiveProgram,
  canApprove,
  createProgram,
  endEnrollment,
  enrollPatient,
  getProgram,
  listPrograms,
  listTemplates,
  patientProgramsForStaff,
  programsForPatient,
  programWorklist,
  SOON_DAYS,
  updateProgram,
} from '../services/programs.js';

/** Programy monitorowania (moduł D14): szablony → projekt → zatwierdzenie lekarza → zapis pacjenta → terminy. */
export async function programRoutes(app: FastifyInstance): Promise<void> {
  const staff = (req: FastifyRequest, roles?: Parameters<typeof requireStaff>[1]) => {
    const auth = requireStaff(req, roles);
    const orgId = staffOrgId(auth.user);
    if (!orgId) throw badRequest('org_required');
    requireModule('monitoring-programs', { orgId });
    return { auth, orgId };
  };
  const Test = z.object({
    key: z.string().max(40).optional().default(''),
    name: z.string().min(1).max(120),
    loinc: z.array(z.string().max(12)).min(1).max(10),
    intervalMonths: z.number().int().min(1).max(120),
  });
  const ProgramInput = z.object({
    name: z.string().max(120).optional(),
    consultMonths: z.number().int().min(1).max(60).nullable().optional(),
    tests: z.array(Test).min(1).max(40).optional(),
    note: z.string().max(1000).nullable().optional(),
  });

  app.get('/api/staff/programs/meta', async (req) => {
    const { auth, orgId } = staff(req);
    return { templates: listTemplates(), canApprove: await canApprove(auth.user, orgId), soonDays: SOON_DAYS };
  });

  app.get('/api/staff/programs', async (req) => {
    const { orgId } = staff(req);
    const q = query(req, z.object({ archived: z.enum(['1', '0']).optional() }));
    return { items: listPrograms(orgId, { includeArchived: q.archived === '1' }) };
  });

  app.post('/api/staff/programs', async (req) => {
    const { auth, orgId } = staff(req, ['practitioner', 'admin']);
    const input = body(req, ProgramInput.extend({ templateId: z.string().max(40).optional() }));
    return createProgram(actorOf(req), auth.user, orgId, { ...input, note: input.note ?? undefined });
  });

  app.get('/api/staff/programs/:id', async (req) => {
    const { orgId } = staff(req);
    return getProgram(orgId, params(req, IdParams).id);
  });

  app.put('/api/staff/programs/:id', async (req) => {
    const { orgId } = staff(req, ['practitioner', 'admin']);
    return updateProgram(actorOf(req), orgId, params(req, IdParams).id, body(req, ProgramInput));
  });

  app.post('/api/staff/programs/:id/approve', async (req) => {
    const { auth, orgId } = staff(req, ['practitioner']);
    return approveProgram(actorOf(req), auth.user, orgId, params(req, IdParams).id);
  });

  app.post('/api/staff/programs/:id/archive', async (req) => {
    const { orgId } = staff(req, ['practitioner', 'admin']);
    return archiveProgram(actorOf(req), orgId, params(req, IdParams).id);
  });

  app.get('/api/staff/program-worklist', async (req) => {
    const { orgId } = staff(req);
    const q = query(req, z.object({ programId: zId.optional(), state: z.enum(['po-terminie', 'wkrotce']).optional() }));
    return { items: await programWorklist(actorOf(req), orgId, q) };
  });

  app.get('/api/staff/patients/:id/programs', async (req) => {
    const { auth, orgId } = staff(req);
    return { items: await patientProgramsForStaff(actorOf(req), auth.user, orgId, params(req, IdParams).id) };
  });

  app.post('/api/staff/patients/:id/programs', async (req) => {
    const { auth, orgId } = staff(req, ['practitioner', 'reception', 'admin']);
    const input = body(req, z.object({ programId: zId, startOn: zDate.optional(), note: z.string().max(500).optional() }));
    return enrollPatient(actorOf(req), auth.user, orgId, { patientId: params(req, IdParams).id, ...input });
  });

  app.post('/api/staff/program-enrollments/:id/end', async (req) => {
    const { auth, orgId } = staff(req, ['practitioner', 'reception', 'admin']);
    endEnrollment(actorOf(req), auth.user, orgId, params(req, IdParams).id);
    return { ok: true };
  });

  // --- pacjent -----------------------------------------------------------------------------------------------------
  app.get('/api/me/programs', async (req) => {
    const auth = requirePatient(req);
    return { items: await programsForPatient(actorOf(req), auth.patientRef), soonDays: SOON_DAYS };
  });
}
