import { describe, expect, it } from 'vitest';
import { buildServer } from './index';

describe('server', () => {
  it('GET /health returns status ok', async () => {
    const app = await buildServer();
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { status: string; service: string };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('@eraser/server');
    await app.close();
  });

  it('GET / returns service metadata', async () => {
    const app = await buildServer();
    const res = await app.inject({ method: 'GET', url: '/' });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { name: string; endpoints: string[] };
    expect(body.name).toBe('@eraser/server');
    expect(body.endpoints).toContain('/health');
    await app.close();
  });
});
