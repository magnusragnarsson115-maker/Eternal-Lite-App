import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { actorOf, requireStaff } from '../auth/sessions.js';
import { config } from '../config.js';
import { body, IdParams, params } from '../lib/http.js';
import { badRequest } from '../lib/util.js';
import { requireModule } from '../modules.js';
import { buildBuyerCard } from '../services/aiBuyerCard.js';
import { staffOrgId } from '../services/orgs.js';
import {
  createClient,
  createWebhook,
  deleteWebhook,
  listClients,
  PARTNER_SCOPES,
  pingWebhook,
  revokeClient,
  rotateSecret,
  TOKEN_TTL_SECONDS,
  updateClientScopes,
  WEBHOOK_EVENTS,
} from '../services/partnerApi.js';

/** Administracja API partnerów (D15): klienci OAuth 2.0, zakresy, sekrety, webhooki. Tylko administrator placówki. */
export async function partnerApiRoutes(app: FastifyInstance): Promise<void> {
  const admin = (req: FastifyRequest) => {
    const auth = requireStaff(req, ['admin']);
    const orgId = staffOrgId(auth.user);
    if (!orgId) throw badRequest('org_required');
    requireModule('partner-api', { orgId });
    return { auth, orgId };
  };
  const Scopes = z.array(z.enum(PARTNER_SCOPES)).min(1).max(PARTNER_SCOPES.length);

  // karta dla nabywcy AI (Poradnik Nabywcy AI w ochronie zdrowia) — odpowiedzi z bieżącej konfiguracji
  app.get('/api/admin/ai-buyer-card', async (req) => {
    const auth = requireStaff(req, ['admin', 'practitioner']);
    return buildBuyerCard(staffOrgId(auth.user));
  });

  app.get('/api/admin/api-clients', async (req) => {
    const { orgId } = admin(req);
    return {
      items: listClients(orgId),
      scopes: PARTNER_SCOPES,
      events: WEBHOOK_EVENTS,
      tokenUrl: `${config.publicUrl}/oauth2/token`,
      fhirBase: `${config.publicUrl}/fhir/R4`,
      tokenTtlSeconds: TOKEN_TTL_SECONDS,
    };
  });

  app.post('/api/admin/api-clients', async (req) => {
    const { orgId } = admin(req);
    const input = body(
      req,
      z.object({ name: z.string().min(1).max(120), scopes: Scopes, contact: z.string().max(200).optional(), purpose: z.string().min(1).max(500), legalBasisConfirmed: z.boolean() }),
    );
    return createClient(actorOf(req), orgId, input);
  });

  app.put('/api/admin/api-clients/:id/scopes', async (req) => {
    const { orgId } = admin(req);
    return updateClientScopes(actorOf(req), orgId, params(req, IdParams).id, body(req, z.object({ scopes: Scopes })).scopes);
  });

  app.post('/api/admin/api-clients/:id/rotate', async (req) => {
    const { orgId } = admin(req);
    return rotateSecret(actorOf(req), orgId, params(req, IdParams).id);
  });

  app.post('/api/admin/api-clients/:id/revoke', async (req) => {
    const { orgId } = admin(req);
    return revokeClient(actorOf(req), orgId, params(req, IdParams).id);
  });

  app.post('/api/admin/api-clients/:id/webhooks', async (req) => {
    const { orgId } = admin(req);
    const input = body(req, z.object({ url: z.string().min(8).max(500), events: z.array(z.string().max(40)).min(1).max(10) }));
    return createWebhook(actorOf(req), orgId, params(req, IdParams).id, input);
  });

  app.delete('/api/admin/api-webhooks/:id', async (req) => {
    const { orgId } = admin(req);
    deleteWebhook(actorOf(req), orgId, params(req, IdParams).id);
    return { ok: true };
  });

  app.post('/api/admin/api-webhooks/:id/ping', async (req) => {
    const { orgId } = admin(req);
    return { deliveryId: pingWebhook(actorOf(req), orgId, params(req, IdParams).id) };
  });
}
