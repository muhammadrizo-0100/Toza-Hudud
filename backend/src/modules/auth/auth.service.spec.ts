import { after, describe, it } from 'node:test';
import * as assert from 'node:assert';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { AdminRole } from '../../database/entities/admin.entity';

const REAL_PASSWORD = 'k7#Qv2-long-random-9xLm';
const savedEnv = { NODE_ENV: process.env.NODE_ENV, INITIAL_ADMIN_PASSWORD: process.env.INITIAL_ADMIN_PASSWORD };

function setEnv(values: { NODE_ENV?: string; INITIAL_ADMIN_PASSWORD?: string }): void {
  for (const key of ['NODE_ENV', 'INITIAL_ADMIN_PASSWORD'] as const) {
    const value = values[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

interface Saved {
  username: string;
  passwordHash: string;
}

function buildService(rows: object[]): { service: AuthService; saved: Saved[] } {
  const saved: Saved[] = [];
  const repo = {
    count: async () => rows.length,
    create: (row: Saved) => row,
    save: async (row: Saved) => saved.push(row),
    findOne: async ({ where }: { where: { username: string } | { username: string }[] }) => {
      const names = (Array.isArray(where) ? where : [where]).map((condition) => condition.username);
      return rows.find((row) => names.includes((row as Saved).username)) ?? null;
    }
  };
  const jwt = { sign: () => 'token' };
  return { service: new AuthService(repo as never, jwt as never), saved };
}

async function superAdmin() {
  return {
    id: 1,
    username: 'admin',
    passwordHash: await bcrypt.hash(REAL_PASSWORD, 4),
    fullName: 'Root',
    role: AdminRole.SUPERADMIN,
    districtId: null,
    workerId: null,
    isActive: true
  };
}

describe('AuthService', () => {
  after(() => setEnv(savedEnv));

  it('refuses passwords written in the code for a SuperAdmin that has another password', async () => {
    const { service } = buildService([await superAdmin()]);
    for (const username of ['admin', 'superadmin']) {
      for (const password of ['admin123', 'superadmin123']) {
        await assert.rejects(service.login(username, password), /noto/);
      }
    }
  });

  it('lets the SuperAdmin in with the real password', async () => {
    const { service } = buildService([await superAdmin()]);
    assert.strictEqual((await service.login('admin', REAL_PASSWORD)).user.id, 1);
  });

  it('does not create an account with a default password in production', async () => {
    setEnv({ NODE_ENV: 'production' });
    const { service, saved } = buildService([]);
    await assert.rejects(service.seedDefaultAdmin(), /INITIAL_ADMIN_PASSWORD/);
    assert.strictEqual(saved.length, 0);
  });

  it('refuses a short initial password', async () => {
    setEnv({ NODE_ENV: 'production', INITIAL_ADMIN_PASSWORD: 'admin123' });
    const { service, saved } = buildService([]);
    await assert.rejects(service.seedDefaultAdmin(), /at least/);
    assert.strictEqual(saved.length, 0);
  });

  it('creates the first account with the configured password', async () => {
    setEnv({ NODE_ENV: 'production', INITIAL_ADMIN_PASSWORD: REAL_PASSWORD });
    const { service, saved } = buildService([]);
    await service.seedDefaultAdmin();
    assert.strictEqual(saved[0].username, 'admin');
    assert.ok(await bcrypt.compare(REAL_PASSWORD, saved[0].passwordHash));
  });

  it('uses a random password outside production when none is configured', async () => {
    setEnv({ NODE_ENV: 'development' });
    const { service, saved } = buildService([]);
    await service.seedDefaultAdmin();
    assert.strictEqual(await bcrypt.compare('admin123', saved[0].passwordHash), false);
  });
});
