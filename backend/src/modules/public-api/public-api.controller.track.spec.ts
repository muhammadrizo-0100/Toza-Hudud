import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PublicApiController } from './public-api.controller';

type Row = {
  id: number;
  status: string;
  mahallaName: string | null;
  address: string | null;
  beforePhotoUrl: string;
  afterPhotoUrl: string | null;
  createdAt: Date;
  completedAt: Date | null;
  citizenPhone: string;
};

const row = (id: number): Row => ({
  id,
  status: 'new',
  mahallaName: 'Mahalla',
  address: 'Ko‘cha 1',
  beforePhotoUrl: '/uploads/a.jpg',
  afterPhotoUrl: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  completedAt: null,
  citizenPhone: '+998901234567'
});

function makeController(rowsByCall: Row[] = []) {
  const seen: Array<{ tail: string; id?: number }> = [];
  const requests = {
    findByCitizenPhone: async (tail: string, id?: number) => {
      seen.push({ tail, id });
      return id ? rowsByCall.filter((r) => r.id === id) : rowsByCall;
    },
    findOne: async () => {
      throw new Error('track must not look requests up by id alone');
    },
    findAll: async () => {
      throw new Error('track must not use the free-text search');
    }
  };
  return { controller: new PublicApiController(requests as never, {} as never, {} as never), seen };
}

describe('PublicApiController.trackRequest', () => {
  it('refuses a lookup by id alone, so request ids cannot be walked', async () => {
    const { controller, seen } = makeController([row(1)]);
    await assert.rejects(() => controller.trackRequest(undefined, '1'), BadRequestException);
    assert.deepStrictEqual(seen, []);
  });

  it('refuses a partial phone number', async () => {
    const { controller } = makeController([row(1)]);
    await assert.rejects(() => controller.trackRequest('9', undefined), BadRequestException);
    await assert.rejects(() => controller.trackRequest('9012345', undefined), BadRequestException);
  });

  it('matches on the last 9 digits whatever the formatting', async () => {
    const { controller, seen } = makeController([row(1), row(2)]);
    const result = (await controller.trackRequest('+998 (90) 123-45-67', undefined)) as Array<{ id: number }>;
    assert.strictEqual(result.length, 2);
    assert.deepStrictEqual(seen, [{ tail: '901234567', id: undefined }]);
  });

  it('returns one request when id and phone both match, without the phone number itself', async () => {
    const { controller } = makeController([row(7)]);
    const result = (await controller.trackRequest('901234567', '7')) as Record<string, unknown>;
    assert.strictEqual(result.id, 7);
    assert.ok(!('citizenPhone' in result));
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'address',
      'afterPhotoUrl',
      'beforePhotoUrl',
      'completedAt',
      'createdAt',
      'id',
      'mahallaName',
      'status'
    ]);
  });

  it('answers 404 when the id does not belong to that phone', async () => {
    const { controller } = makeController([]);
    await assert.rejects(() => controller.trackRequest('901234567', '7'), NotFoundException);
  });

  it('rejects a malformed id', async () => {
    const { controller } = makeController([row(1)]);
    for (const bad of ['abc', '-3', '1.5', '0']) {
      await assert.rejects(() => controller.trackRequest('901234567', bad), BadRequestException, bad);
    }
  });
});
