import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { actorOf, requireStaff } from '../auth/sessions.js';
import { body, IdParams, params, query } from '../lib/http.js';
import { forbidden } from '../lib/util.js';
import {
  confirmNewsletter,
  isSiteOperator,
  LEAD_STATUSES,
  legalDoc,
  listLeads,
  newsletterCsv,
  newsletterOverview,
  publicSite,
  submitContact,
  subscribeNewsletter,
  unsubscribeNewsletter,
  updateLead,
} from '../services/website.js';

/** Strona projektu (/strona): treści publiczne, kontakt, newsletter; panel operatora: zapytania i lista newslettera. */
export async function websiteRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/public/site', async () => publicSite());

  app.get('/api/public/site/legal/:id', async (req) => legalDoc(params(req, z.object({ id: z.string().max(20) })).id));

  app.post('/api/public/site/contact', async (req) => {
    const input = body(
      req,
      z.object({
        name: z.string().max(120),
        email: z.string().max(200),
        phone: z.string().max(40).optional(),
        organization: z.string().max(200).optional(),
        role: z.string().max(120).optional(),
        topic: z.string().max(20),
        message: z.string().max(4000),
        newsletter: z.boolean().optional(),
        newsletterConsentVersion: z.string().max(60).optional(),
        locale: z.enum(['pl', 'en']).optional(),
        website: z.string().max(200).optional(),
      }),
    );
    return submitContact(input, req.ip);
  });

  app.post('/api/public/newsletter', async (req) => {
    const input = body(req, z.object({ email: z.string().max(200), consent: z.boolean(), consentVersion: z.string().max(60).optional(), source: z.string().max(30).optional(), locale: z.enum(['pl', 'en']).optional() }));
    return subscribeNewsletter(input, req.ip);
  });

  app.post('/api/public/newsletter/confirm', async (req) => confirmNewsletter(body(req, z.object({ token: z.string().min(10).max(100) })).token, req.ip));

  app.post('/api/public/newsletter/unsubscribe', async (req) => unsubscribeNewsletter(body(req, z.object({ code: z.string().min(10).max(120) })).code, req.ip));

  // --- operator strony (administrator organizacji operatora) ---------------------------------------------------------
  const operator = (req: FastifyRequest) => {
    const auth = requireStaff(req, ['admin']);
    if (!isSiteOperator(auth.user)) throw forbidden('site_operator_only');
    return auth;
  };

  app.get('/api/admin/site/leads', async (req) => {
    operator(req);
    const q = query(req, z.object({ status: z.enum(LEAD_STATUSES).optional() }));
    return { items: listLeads(actorOf(req), q.status), statuses: LEAD_STATUSES };
  });

  app.put('/api/admin/site/leads/:id', async (req) => {
    const auth = operator(req);
    const input = body(req, z.object({ status: z.enum(LEAD_STATUSES).optional(), note: z.string().max(2000).optional() }));
    return updateLead(actorOf(req), auth.user, params(req, IdParams).id, input);
  });

  app.get('/api/admin/site/newsletter', async (req) => {
    operator(req);
    return newsletterOverview(actorOf(req));
  });

  app.get('/api/admin/site/newsletter.csv', async (req, reply) => {
    operator(req);
    return reply
      .type('text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="eternal-newsletter.csv"')
      .header('Cache-Control', 'no-store')
      .send(newsletterCsv(actorOf(req)));
  });
}
