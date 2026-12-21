import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { phoneTail } from './phone-tail';

describe('phoneTail', () => {
  it('matches the same number however it is formatted', () => {
    const expected = '901234567';
    assert.strictEqual(phoneTail('+998 90 123 45 67'), expected);
    assert.strictEqual(phoneTail('998901234567'), expected);
    assert.strictEqual(phoneTail('90-123-45-67'), expected);
    assert.strictEqual(phoneTail('(90) 1234567'), expected);
  });

  it('rejects anything shorter than a full number, so one digit cannot match many people', () => {
    assert.strictEqual(phoneTail('9'), null);
    assert.strictEqual(phoneTail('90123456'), null);
    assert.strictEqual(phoneTail('abc'), null);
    assert.strictEqual(phoneTail(''), null);
    assert.strictEqual(phoneTail(undefined), null);
  });

  it('never lets letters or wildcards through', () => {
    assert.strictEqual(phoneTail('%%%%%%%%%'), null);
    assert.strictEqual(phoneTail("9012345'67"), '901234567');
  });
});
