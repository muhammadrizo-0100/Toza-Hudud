import { after, before, beforeEach, describe, it } from 'node:test';
import * as assert from 'node:assert';
import { INestApplication, Module, NotFoundException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { AdminRole } from '../../database/entities/admin.entity';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';

const SECRET = 'access-test-secret-that-is-long-enough-0123456789';

type Row = { id: number; districtId: number; assignedWorkerId: number | null };
const ROWS: Record<number, Row> = {
  1: { id: 1, districtId: 1, assignedWorkerId: 5 },
  2: { id: 2, districtId: 2, assignedWorkerId: 6 }
};
const WORKERS: Record<number, { id: number; districtId: number }> = {
  5: { id: 5, districtId: 1 },
  6: { id: 6, districtId: 2 }
};

const calls: string[] = [];
const fakeService = {
  findOne: async (id: number) => {
    const row = ROWS[id];
    if (!row) throw new NotFoundException();
    return row;
  },
  findWorkerOrFail: async (id: number) => WORKERS[id],
  assignWorker: async (id: number) => (calls.push(`assign:${id}`), { id }),
  verifyWork: async (id: number) => (calls.push(`verify:${id}`), { id }),
  rejectWork: async (id: number) => (calls.push(`reject:${id}`), { id }),
  submitWork: async (id: number) => (calls.push(`submit:${id}`), { id }),
  getMapPoints: async (districtId?: number) => (calls.push(`map:${districtId}`), []),
  findAll: async () => ({ items: [] }),
  create: async () => (calls.push('create'), { id: 99 })
};

@Module({
  imports: [ConfigModule.forRoot({ ignoreEnvFile: true, ignoreEnvVars: true, load: [() => ({ JWT_SECRET: SECRET })] }), JwtModule.register({ secret: SECRET })],
  controllers: [RequestsController],
  providers: [{ provide: RequestsService, useValue: fakeService }]
})
class AccessTestModule {}

describe('RequestsController access rules (real guards, fake service)', () => {
  let app: INestApplication;
  let baseUrl = '';
  let jwt: JwtService;

  const token = (role: AdminRole, extra: Partial<JwtPayload> = {}) =>
    jwt.sign({ id: 7, username: 'u', role, districtId: 1, workerId: null, fullName: 'T', ...extra });

  const call = async (method: string, path: string, bearer?: string, body?: unknown) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
        ...(body ? { 'content-type': 'application/json' } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    return res.status;
  };

  before(async () => {
    app = await NestFactory.create(AccessTestModule, { logger: false });
    app.setGlobalPrefix('api');
    await app.listen(0, '127.0.0.1');
    baseUrl = `${await app.getUrl()}/api`.replace('[::1]', '127.0.0.1');
    jwt = app.get(JwtService);
  });

  after(async () => {
    await app.close();
  });

  beforeEach(() => {
    calls.length = 0;
  });

  it('rejects requests without a token', async () => {
    assert.strictEqual(await call('PATCH', '/requests/1/verify'), 401);
  });

  it('keeps field staff away from assign, verify and reject', async () => {
    for (const role of [AdminRole.DRIVER, AdminRole.INSPECTOR]) {
      const t = token(role, { workerId: 5 });
      assert.strictEqual(await call('PATCH', '/requests/1/verify', t), 403, `${role} verify`);
      assert.strictEqual(await call('PATCH', '/requests/1/reject', t, { reason: 'x' }), 403, `${role} reject`);
      assert.strictEqual(await call('PATCH', '/requests/1/assign', t, { workerId: 5 }), 403, `${role} assign`);
    }
    assert.deepStrictEqual(calls, []);
  });

  it('lets a manager or dispatcher act on their own district', async () => {
    for (const role of [AdminRole.MANAGER, AdminRole.DISPATCHER]) {
      const t = token(role);
      assert.strictEqual(await call('PATCH', '/requests/1/verify', t), 200, `${role} verify`);
      assert.strictEqual(await call('PATCH', '/requests/1/reject', t, { reason: 'x' }), 200, `${role} reject`);
      assert.strictEqual(await call('PATCH', '/requests/1/assign', t, { workerId: 5 }), 200, `${role} assign`);
    }
    assert.strictEqual(calls.length, 6);
  });

  it('blocks a manager from another district', async () => {
    const t = token(AdminRole.MANAGER, { districtId: 2 });
    assert.strictEqual(await call('PATCH', '/requests/1/verify', t), 403);
    assert.strictEqual(await call('PATCH', '/requests/1/reject', t, { reason: 'x' }), 403);
    assert.strictEqual(await call('PATCH', '/requests/1/assign', t, { workerId: 6 }), 403);
    assert.strictEqual(await call('GET', '/requests/1', t), 403);
    assert.deepStrictEqual(calls, []);
  });

  it('refuses to assign a worker from a different district', async () => {
    const t = token(AdminRole.DISPATCHER);
    assert.strictEqual(await call('PATCH', '/requests/1/assign', t, { workerId: 6 }), 403);
    assert.deepStrictEqual(calls, []);
  });

  it('lets SuperAdmin act on any district', async () => {
    const t = token(AdminRole.SUPERADMIN, { districtId: null });
    assert.strictEqual(await call('PATCH', '/requests/2/verify', t), 200);
    assert.strictEqual(await call('GET', '/requests/2', t), 200);
  });

  it('lets field staff submit only requests assigned to their worker', async () => {
    const t = token(AdminRole.DRIVER, { workerId: 5 });
    assert.strictEqual(await call('PATCH', '/requests/1/submit', t, { afterPhotoUrl: '/uploads/a.jpg' }), 200);
    assert.strictEqual(await call('PATCH', '/requests/2/submit', t, { afterPhotoUrl: '/uploads/a.jpg' }), 403);
    assert.deepStrictEqual(calls, ['submit:1']);
  });

  it('scopes the map to the caller district and lets SuperAdmin choose', async () => {
    await call('GET', '/requests/map?districtId=2', token(AdminRole.MANAGER));
    await call('GET', '/requests/map?districtId=2', token(AdminRole.SUPERADMIN, { districtId: null }));
    await call('GET', '/requests/map?districtId=2', token(AdminRole.DRIVER, { districtId: null }));
    assert.deepStrictEqual(calls, ['map:1', 'map:2', 'map:-1']);
  });

  it('stops a manager creating a request in another district', async () => {
    const t = token(AdminRole.MANAGER);
    assert.strictEqual(await call('POST', '/requests', t, { districtId: 2 }), 403);
    // Own district passes the access check and only then fails on the missing photo.
    assert.strictEqual(await call('POST', '/requests', t, { districtId: 1 }), 400);
    assert.ok(!calls.includes('create'));
  });
});
