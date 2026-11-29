import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireStaff } from '../auth/sessions.js';
import { params, query } from '../lib/http.js';
import { badRequest, notFound } from '../lib/util.js';
import { staffOrgId } from '../services/orgs.js';
import { APP_IDS, APPS, clinicEntry, doctorEntry, entriesForOrg, manifestFor, type AppId } from '../services/entries.js';

/** Trzy wejścia (Pacjent, Placówka, Lekarz): manifesty PWA, wejścia danej placówki i danego lekarza, linki i QR. */
export async function entryRoutes(app: FastifyInstance): Promise<void> {
  app.get('/manifest/:file', async (req, reply) => {
    const { file } = params(req, z.object({ file: z.string().max(40) }));
    const appId = file.replace(/\.webmanifest$/, '') as AppId;
    if (!APP_IDS.includes(appId)) throw notFound();
    const q = query(req, z.object({ o: z.string().max(80).optional(), l: z.string().max(80).optional() }));
    return reply.type('application/manifest+json; charset=utf-8').header('Cache-Control', 'no-cache').send(await manifestFor(appId, q));
  });

  app.get('/api/public/apps', async () => ({ items: APP_IDS.map((id) => APPS[id]) }));

  app.get('/api/public/entry/clinic/:key', async (req) => {
    const { key } = params(req, z.object({ key: z.string().min(1).max(80) }));
    const c = await clinicEntry(key);
    if (!c) throw notFound('clinic_not_found');
    return c;
  });

  app.get('/api/public/entry/doctor/:key', async (req) => {
    const { key } = params(req, z.object({ key: z.string().min(1).max(80) }));
    const d = await doctorEntry(key);
    if (!d) throw notFound('doctor_not_found');
    return d;
  });

  app.get('/api/admin/entries', async (req) => {
    const auth = requireStaff(req, ['admin', 'reception', 'practitioner']);
    const orgId = staffOrgId(auth.user);
    if (!orgId) throw badRequest('org_required');
    return entriesForOrg(orgId);
  });
}
