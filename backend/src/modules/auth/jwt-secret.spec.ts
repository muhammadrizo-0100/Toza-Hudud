import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { resolveJwtSecret } from './jwt-secret';

describe('resolveJwtSecret', () => {
  it('uses the configured secret', () => {
    assert.strictEqual(resolveJwtSecret({ JWT_SECRET: '  my-long-random-secret  ', NODE_ENV: 'production' }), 'my-long-random-secret');
  });

  it('refuses to start in production without a secret', () => {
    assert.throws(() => resolveJwtSecret({ NODE_ENV: 'production' }), /JWT_SECRET must be set/);
    assert.throws(() => resolveJwtSecret({ JWT_SECRET: '   ', NODE_ENV: 'production' }), /JWT_SECRET must be set/);
  });

  it('uses one random secret per process outside production, never a fixed value', () => {
    const first = resolveJwtSecret({});
    const second = resolveJwtSecret({ NODE_ENV: 'development' });
    assert.strictEqual(first, second);
    assert.ok(first.length >= 64);
    assert.notStrictEqual(first, 'secret');
  });

  it('does not warn for an ordinary secret', () => {
    const warnings: string[] = [];
    resolveJwtSecret({ JWT_SECRET: 'a-fresh-random-secret-value' }, (m) => warnings.push(m));
    assert.deepStrictEqual(warnings, []);
  });
});
