import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { BadRequestException } from '@nestjs/common';
import { createdWithin, parseDateRange, tashkentDay, trendDays } from './date-range';

const now = new Date('2026-03-10T12:00:00+05:00');

describe('date range', () => {
  it('reads a plain date as the whole Tashkent day', () => {
    const range = parseDateRange('2026-03-10', '2026-03-10');
    assert.strictEqual(range.start?.toISOString(), '2026-03-09T19:00:00.000Z');
    assert.strictEqual(range.end?.toISOString(), '2026-03-10T18:59:59.999Z');
  });

  it('keeps instants as they are and refuses what is not a date', () => {
    assert.strictEqual(parseDateRange('2026-03-01T10:00:00.000Z').start?.toISOString(), '2026-03-01T10:00:00.000Z');
    assert.throws(() => parseDateRange('abc'), BadRequestException);
    assert.throws(() => parseDateRange(undefined, '2026-13-45'), BadRequestException);
  });

  it('puts a night-time request on the Tashkent day, not the UTC one', () => {
    assert.strictEqual(tashkentDay(new Date('2026-03-09T21:00:00.000Z')), '2026-03-10');
  });

  it('draws the chosen period, or the last week', () => {
    assert.deepStrictEqual(trendDays({}, now), ['2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07', '2026-03-08', '2026-03-09', '2026-03-10']);
    assert.strictEqual(trendDays(parseDateRange('2026-02-08'), now).length, 31);
    assert.deepStrictEqual(trendDays(parseDateRange('2026-02-27', '2026-03-01'), now), ['2026-02-27', '2026-02-28', '2026-03-01']);
    assert.strictEqual(trendDays(parseDateRange('2020-01-01'), now).length, 366);
  });

  it('gives the same condition to every query', () => {
    assert.strictEqual(createdWithin({}).condition, '1=1');
    assert.strictEqual(createdWithin(parseDateRange('2026-03-01', '2026-03-02')).condition, 'r.created_at >= :startDate AND r.created_at <= :endDate');
  });
});
