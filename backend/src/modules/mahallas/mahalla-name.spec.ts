import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { mahallaNameKey } from './mahalla-name';

describe('mahallaNameKey', () => {
  it('treats other spellings of one mahalla as the same', () => {
    for (const other of [' gulshan mfy ', 'GULSHAN', 'Gulshan  mahallasi', 'Gulshan mahalla']) {
      assert.strictEqual(mahallaNameKey(other), mahallaNameKey('Gulshan MFY'), other);
    }
    assert.strictEqual(mahallaNameKey('To‘qimachi MFY'), mahallaNameKey("to'qimachi"));
    assert.strictEqual(mahallaNameKey('Гулшан МФЙ'), mahallaNameKey('гулшан'));
  });

  it('keeps different mahallas apart', () => {
    assert.notStrictEqual(mahallaNameKey('Gulshan'), mahallaNameKey('Gulshanobod'));
    assert.notStrictEqual(mahallaNameKey('Yangi Hayot'), mahallaNameKey('Hayot'));
  });
});
