import cors from '@fastify/cors';
import Fastify from 'fastify';

/**
 * Fastify collab-server stub.
 *
 * This is intentionally minimal for the MVP scaffold — it exposes a health
 * endpoint so the web app and CI have something to point at. Future work will
 * add Hocuspocus/Yjs multiplayer, auth, presence, and snapshot persistence.
 */
export async function buildServer() {
  const app = Fastify({
    logger: { level: process.env.LOG_LEVEL ?? 'info' },
  });

  await app.register(cors, {
    origin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(','),
    credentials: true,
  });

  app.get('/health', async () => ({
    status: 'ok',
    service: '@eraser/server',
    time: new Date().toISOString(),
  }));

  app.get('/', async () => ({
    name: '@eraser/server',
    version: '0.0.1',
    endpoints: ['/health'],
  }));

  return app;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('/src/index.ts') === true;

if (isMain) {
  const port = Number(process.env.PORT ?? 4000);
  const host = process.env.HOST ?? '0.0.0.0';
  buildServer()
    .then((app) => app.listen({ port, host }))
    .then((address) => {
      // eslint-disable-next-line no-console
      console.log(`[@eraser/server] listening on ${address}`);
    })
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.error('[@eraser/server] failed to start', err);
      process.exit(1);
    });
}
