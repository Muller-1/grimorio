/**
 * Apoio por assinatura (ADR-019). Só a própria conta, com login:
 *
 *   GET  /api/v1/me/support         nível em vigor
 *   POST /api/v1/me/support/check   conferir agora no Apoia.se
 *
 * O e-mail consultado é sempre o da sessão (verificado pelo Google): ninguém consegue puxar o
 * apoio de outra pessoa digitando o e-mail dela.
 */
import type { FastifyPluginAsync } from 'fastify';
import type { PostgresDatabase } from '../../db/client';
import { requireUser } from '../auth/routes';
import { supportService } from './service';
import type { SupportSource } from './source';

export const supportRoutes: FastifyPluginAsync<{ source: SupportSource | null }> = async (
  app,
  { source },
) => {
  const support = supportService((app.db as PostgresDatabase).orm, app.ports, source, app.log);

  app.get('/api/v1/me/support', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    const user = await requireUser(request, reply);
    if (!user) return reply;
    return support.status(user.id, user.email);
  });

  app.post('/api/v1/me/support/check', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    const user = await requireUser(request, reply);
    if (!user) return reply;
    return support.check(user.id, user.email);
  });
};
