import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { shouldSynchronizeSchema } from './schema-sync';

describe('shouldSynchronizeSchema', () => {
  it('keeps synchronizing during local development', () => {
    assert.strictEqual(shouldSynchronizeSchema({}), true);
    assert.strictEqual(shouldSynchronizeSchema({ NODE_ENV: 'development' }), true);
  });

  it('does not rewrite the production schema by default', () => {
    assert.strictEqual(shouldSynchronizeSchema({ NODE_ENV: 'production' }), false);
  });

  it('lets DB_SYNCHRONIZE decide explicitly, in either direction', () => {
    assert.strictEqual(shouldSynchronizeSchema({ NODE_ENV: 'production', DB_SYNCHRONIZE: 'true' }), true);
    assert.strictEqual(shouldSynchronizeSchema({ NODE_ENV: 'production', DB_SYNCHRONIZE: ' TRUE ' }), true);
    assert.strictEqual(shouldSynchronizeSchema({ NODE_ENV: 'development', DB_SYNCHRONIZE: 'false' }), false);
  });

  it('ignores unrecognised values and falls back to the environment default', () => {
    assert.strictEqual(shouldSynchronizeSchema({ NODE_ENV: 'production', DB_SYNCHRONIZE: '1' }), false);
    assert.strictEqual(shouldSynchronizeSchema({ DB_SYNCHRONIZE: 'yes' }), true);
  });
});
