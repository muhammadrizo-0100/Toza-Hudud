import { after, before, describe, it } from 'node:test';
import * as assert from 'node:assert';
import * as http from 'node:http';
import express from 'express';
import { RATE_LIMIT_RULES, buildRateLimiter } from './rate-limits';

describe('rate limit rules', () => {
  it('cover login, the public request form and public tracking', () => {
    const paths = RATE_LIMIT_RULES.map((rule) => rule.path);
    assert.deepStrictEqual(paths.sort(), ['/api/auth/login', '/api/public/requests', '/api/public/track']);
  });

  it('keep login stricter than tracking', () => {
    const rule = (path: string) => RATE_LIMIT_RULES.find((r) => r.path === path)!;
    assert.ok(rule('/api/auth/login').max <= 10);
    assert.ok(rule('/api/public/track').max <= 60);
  });
});

describe('buildRateLimiter on a real server', () => {
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    const app = express();
    app.use('/limited', buildRateLimiter({ windowMs: 60_000, max: 3 }));
    app.get('/limited', (_req, res) => {
      res.json({ ok: true });
    });
    app.get('/free', (_req, res) => {
      res.json({ ok: true });
    });
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('answers 429 once the limit is used up, and leaves other paths alone', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      statuses.push((await fetch(`${baseUrl}/limited`)).status);
    }
    assert.deepStrictEqual(statuses, [200, 200, 200, 429, 429]);
    assert.strictEqual((await fetch(`${baseUrl}/free`)).status, 200);
  });
});
