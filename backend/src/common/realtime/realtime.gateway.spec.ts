import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RealtimeGateway } from './realtime.gateway';

const secret = 'test-only-realtime-secret-000000000000';
const jwt = new JwtService();
const gateway = new RealtimeGateway(jwt, { get: (key: string) => (key === 'JWT_SECRET' ? secret : 'test') } as unknown as ConfigService);

function connect(token?: string) {
  const rooms: string[] = [];
  let dropped = false;
  gateway.handleConnection({
    id: 'x',
    handshake: { auth: { token } },
    join: (room: string) => rooms.push(room),
    disconnect: () => (dropped = true)
  } as never);
  return { rooms, dropped };
}

const sign = (role: string, key = secret) => jwt.sign({ id: 7, role, districtId: 3 }, { secret: key });

describe('realtime connection', () => {
  it('drops a client without a valid token and gives it no room', () => {
    for (const token of [undefined, 'junk', sign('SuperAdmin', 'another-secret-another-secret-000000')]) {
      assert.deepStrictEqual(connect(token), { rooms: [], dropped: true });
    }
  });

  it('takes rooms from the token', () => {
    assert.deepStrictEqual(connect(sign('SuperAdmin')).rooms, ['room:superadmin', 'room:admin_7']);
    assert.deepStrictEqual(connect(sign('Manager')).rooms, ['room:district_3', 'room:admin_7']);
    assert.deepStrictEqual(connect(sign('Driver')).rooms, ['room:admin_7']);
  });
});
