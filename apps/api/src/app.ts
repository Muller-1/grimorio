/**
 * Ponto único onde a API é montada (plano v2, 6.5). Os testes de integração chamam `buildApp`
 * com portas e banco de teste; o servidor chama com os padrões do ambiente.
 */
import { loadAllBookSubclasses } from '@grimorio/rules';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Env } from './config/env';
import { createDatabase, isPostgresDatabase, type DatabasePort } from './db/client';
import { authRoutes } from './modules/auth/routes';
import { campaignRoutes } from './modules/campaigns/routes';
import { characterRoutes } from './modules/characters/routes';
import { proxyGuard } from './modules/proxy-guard';
import { supportRoutes } from './modules/support/routes';
import { apoiaseSource, type SupportSource } from './modules/support/source';
import { systemRoutes } from './modules/system/routes';
import { metrics, type MetricsOptions } from './plugins/metrics';
import { rateLimit, type RateRule } from './plugins/rate-limit';
import { testApi } from './plugins/test-api';
import { defaultPorts, type Ports } from './ports';

export interface BuildOptions {
  /** Troca portas específicas (ex.: relógio parado, ids em sequência). */
  ports?: Partial<Ports>;
  /** Banco já criado (quem passa é responsável por fechar). Sem isso, usa DATABASE_URL. */
  db?: DatabasePort;
  /**
   * Limite de pedidos nas rotas de escrita. Ligado fora dos testes; um teste pode passar regras
   * próprias (ex.: limite 2) para conferir o 429.
   */
  rateLimit?: boolean | RateRule[];
  /** Fonte do apoio por assinatura (os testes passam uma falsa). Padrão: o Apoia.se. */
  supportSource?: SupportSource;
  /** Intervalos do medidor (os testes encurtam o resumo do minuto). */
  metrics?: MetricsOptions;
  /** Para onde vão as linhas do log (os testes leem o que foi escrito). Padrão: a saída padrão. */
  logStream?: { write(line: string): void };
}

export async function buildApp(env: Env, options: BuildOptions = {}): Promise<FastifyInstance> {
  // Subclasses do livro (ADR-018): no site chegam sob demanda; aqui entram todas de uma vez,
  // para o resumo da mesa e a conferência das fichas calcularem com elas.
  await loadAllBookSubclasses();
  const ports: Ports = { ...defaultPorts(env.APP_ENV), ...options.ports };
  const db = options.db ?? createDatabase(env.DATABASE_URL, { max: env.DATABASE_POOL_MAX });

  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      // Segredos nunca vão para o log.
      redact: ['req.headers["x-test-token"]', 'req.headers.authorization', 'req.headers.cookie'],
      ...(options.logStream ? { stream: options.logStream } : {}),
    },
    bodyLimit: 256 * 1024,
    // Id de requisição vem da porta (plano v2, RNF-13); o cabeçalho de quem chama é ignorado.
    genReqId: () => ports.ids.uuid(),
    requestIdHeader: false,
  });

  app.decorate('env', env);
  app.decorate('ports', ports);
  app.decorate('db', db);

  app.addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id);
    reply.header('x-content-type-options', 'nosniff');
  });
  if (!options.db) app.addHook('onClose', async () => db.close());

  // Primeiro o medidor (ADR-016), para contar também o que os outros recusam (403, 429).
  await app.register(metrics, options.metrics ?? {});
  // Antes de todas as rotas: publicado, só atende /api/* que chegue pelo site (ADR-009).
  await app.register(proxyGuard);
  const limits = options.rateLimit ?? env.APP_ENV !== 'test';
  if (limits) await app.register(rateLimit, Array.isArray(limits) ? { rules: limits } : {});
  await app.register(systemRoutes);
  // Login e personagens precisam do Postgres. Os testes de unidade usam um banco falso e só
  // exercitam as rotas de sistema e as salvaguardas da API de teste.
  if (isPostgresDatabase(db)) {
    await app.register(authRoutes);
    await app.register(characterRoutes);
    await app.register(campaignRoutes);
    const { APOIASE_API_KEY: key, APOIASE_API_SECRET: secret } = env;
    const source = options.supportSource ?? (key && secret ? apoiaseSource(key, secret) : null);
    if (!source && (key || secret)) {
      app.log.warn('apoiase: falta APOIASE_API_KEY ou APOIASE_API_SECRET; apoio desligado');
    }
    await app.register(supportRoutes, { source });
  }
  if (env.ENABLE_TEST_API) await app.register(testApi);

  return app;
}
