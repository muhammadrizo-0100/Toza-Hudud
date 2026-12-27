import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { computeAccountStats } from './account-stats.helper';
import { AdminRole } from '../../database/entities/admin.entity';
import { JwtPayload } from '../auth/types/jwt-payload.type';

const admins = [
  { id: 1, username: 'admin', role: AdminRole.SUPERADMIN, phone: '+998000000001', districtId: null },
  { id: 2, username: 'manager_two', role: AdminRole.MANAGER, phone: '+998000000002', districtId: 2 },
  { id: 7, username: 'driver', role: AdminRole.DRIVER, phone: '+998000000007', districtId: 1 }
];

const builder: Record<string, unknown> = {
  getCount: async () => 0,
  getRawMany: async () => [],
  getMany: async () => []
};
for (const name of ['where', 'andWhere', 'clone', 'select', 'addSelect', 'groupBy', 'orderBy', 'take']) {
  builder[name] = () => builder;
}

const adminRepo = {
  findOne: async ({ where }: { where: { id?: number; districtId?: number; role?: AdminRole } }) =>
    admins.find((admin) =>
      where.id !== undefined ? admin.id === where.id : admin.districtId === where.districtId && admin.role === where.role
    ) ?? null
};

const viewer = (id: number, role: AdminRole, districtId: number | null): JwtPayload => ({
  id,
  username: 'viewer',
  fullName: 'Viewer',
  role,
  districtId
});
const driver = viewer(7, AdminRole.DRIVER, 1);

const stats = (user: JwtPayload, adminId?: number, districtId?: number) =>
  computeAccountStats(
    adminRepo as never,
    { findOne: async () => null } as never,
    { createQueryBuilder: () => builder } as never,
    user,
    adminId,
    districtId
  );

describe('computeAccountStats access', () => {
  it('does not show another account to someone who is not a SuperAdmin', async () => {
    await assert.rejects(stats(driver, 1), /hisobingiz/);
    await assert.rejects(stats(viewer(2, AdminRole.MANAGER, 2), 7), /hisobingiz/);
    await assert.rejects(stats(driver, Number.NaN), /hisobingiz/);
  });

  it('does not show another district', async () => {
    await assert.rejects(stats(driver, undefined, 2), /hisobingiz/);
  });

  it('does not fall back to the district manager when the viewer’s own account is gone', async () => {
    const result = await stats(viewer(99, AdminRole.DISPATCHER, 2));
    assert.strictEqual(result.user.phone, undefined);
  });

  it('shows the viewer their own account', async () => {
    assert.strictEqual((await stats(driver)).user.username, 'driver');
    assert.strictEqual((await stats(driver, 7, 1)).user.username, 'driver');
  });

  it('lets a SuperAdmin and the dashboard service choose', async () => {
    assert.strictEqual((await stats(viewer(1, AdminRole.SUPERADMIN, null), 7)).user.username, 'driver');
    assert.strictEqual((await stats(viewer(0, AdminRole.SUPERADMIN, null), undefined, 2)).user.username, 'manager_two');
  });
});
