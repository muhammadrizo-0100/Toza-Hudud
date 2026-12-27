import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { MahallasService } from './mahallas.service';
import { AdminRole } from '../../database/entities/admin.entity';
import { JwtPayload } from '../auth/types/jwt-payload.type';

const user = (role: AdminRole, districtId: number | null): JwtPayload => ({ id: 9, username: 'u', fullName: 'U', role, districtId });
const boss = user(AdminRole.SUPERADMIN, null);
const dispatcher = user(AdminRole.DISPATCHER, 1);

function harness() {
  const rows = [
    { id: 1, districtId: 1, name: 'Gulshan MFY' },
    { id: 2, districtId: 2, name: 'Bibiona MFY' },
    { id: 3, districtId: 1, name: 'gulshan' }, // added before the check existed
    { id: 4, districtId: 1, name: 'Orzu MFY' }
  ];
  const saved: { id?: number; districtId: number; name: string }[] = [];
  const repo = {
    find: async ({ where }: { where: { districtId: number } }) => rows.filter((row) => row.districtId === where.districtId),
    findOne: async ({ where }: { where: { id: number } }) => {
      const row = rows.find((item) => item.id === where.id);
      return row ? { ...row } : null;
    },
    create: (row: { districtId: number; name: string }) => row,
    save: async (row: { id?: number; districtId: number; name: string }) => {
      saved.push(row);
      return row;
    }
  };
  return { service: new MahallasService(repo as never, {} as never), saved };
}

describe('MahallasService', () => {
  it('refuses a name the district already has, on add and on rename', async () => {
    const { service, saved } = harness();
    await assert.rejects(service.create({ districtId: 1, name: ' Gulshan ' }, boss), ConflictException);
    await assert.rejects(service.update(4, { name: 'Gulshan mahallasi' }, boss), ConflictException);
    assert.strictEqual(saved.length, 0);
  });

  it('allows the same name in another district', async () => {
    const { service, saved } = harness();
    await service.create({ districtId: 2, name: 'Gulshan MFY' }, boss);
    assert.strictEqual(saved.length, 1);
  });

  it('keeps a dispatcher inside their own district', async () => {
    const { service, saved } = harness();
    await assert.rejects(service.create({ districtId: 2, name: 'Yangi' }, dispatcher), ForbiddenException);
    await assert.rejects(service.update(2, { name: 'Yangi' }, dispatcher), ForbiddenException);
    await assert.rejects(service.create({ districtId: 1, name: 'Yangi' }, user(AdminRole.DISPATCHER, null)), ForbiddenException);
    assert.strictEqual(saved.length, 0);
    await service.create({ districtId: 1, name: 'Yangi' }, dispatcher);
    assert.strictEqual(saved.length, 1);
  });

  it('takes only the name and coordinates from an edit', async () => {
    const { service, saved } = harness();
    const body = { name: 'Navbahor', id: 2, districtId: 2, district: { id: 2 } };
    await service.update(1, body, dispatcher);
    assert.deepStrictEqual(saved[0], { id: 1, districtId: 1, name: 'Navbahor' });
  });

  it('lets an already repeated mahalla be edited without renaming it', async () => {
    const { service, saved } = harness();
    await service.update(3, { name: 'Gulshan', centerLat: 41 }, boss);
    assert.strictEqual(saved.length, 1);
  });
});
