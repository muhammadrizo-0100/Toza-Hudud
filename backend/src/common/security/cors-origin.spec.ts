import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { isDevelopmentOrigin, isOriginAllowed } from './cors-origin';

const configured = ['https://toza.example.uz'];

describe('isOriginAllowed', () => {
  it('always allows requests without an Origin header', () => {
    assert.strictEqual(isOriginAllowed(undefined, configured, true), true);
  });

  it('stays open when ALLOWED_ORIGINS is not configured, so existing setups keep working', () => {
    assert.strictEqual(isOriginAllowed('https://anything.example', [], true), true);
    assert.strictEqual(isOriginAllowed('https://anything.example', [], false), true);
  });

  it('allows a listed origin and refuses an unlisted one once configured', () => {
    assert.strictEqual(isOriginAllowed('https://toza.example.uz', configured, true), true);
    assert.strictEqual(isOriginAllowed('https://evil.example', configured, true), false);
    assert.strictEqual(isOriginAllowed('https://evil.example', configured, false), false);
  });

  it('allows development hosts only outside production', () => {
    assert.strictEqual(isOriginAllowed('http://localhost:5174', configured, false), true);
    assert.strictEqual(isOriginAllowed('https://abc-def.trycloudflare.com', configured, false), true);
    assert.strictEqual(isOriginAllowed('http://localhost:5174', configured, true), false);
    assert.strictEqual(isOriginAllowed('https://abc-def.trycloudflare.com', configured, true), false);
  });

  it('is not fooled by look-alike hosts that merely contain a trusted name', () => {
    for (const origin of [
      'https://localhost.evil.com',
      'https://evil-trycloudflare.com',
      'https://trycloudflare.com.evil.com',
      'https://127.0.0.1.evil.com',
      'https://evil.com/?x=localhost'
    ]) {
      assert.strictEqual(isOriginAllowed(origin, configured, false), false, origin);
    }
  });
});

describe('isDevelopmentOrigin', () => {
  it('recognises private networks and rejects public addresses', () => {
    assert.strictEqual(isDevelopmentOrigin('http://192.168.1.20:5174'), true);
    assert.strictEqual(isDevelopmentOrigin('http://10.0.0.5'), true);
    assert.strictEqual(isDevelopmentOrigin('http://172.20.1.1'), true);
    assert.strictEqual(isDevelopmentOrigin('http://172.32.1.1'), false);
    assert.strictEqual(isDevelopmentOrigin('http://8.8.8.8'), false);
    assert.strictEqual(isDevelopmentOrigin('not a url'), false);
  });
});
