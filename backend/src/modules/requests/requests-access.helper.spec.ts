import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { ForbiddenException } from '@nestjs/common';
import { AdminRole } from '../../database/entities/admin.entity';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import {
  REQUEST_REVIEW_ROLES,
  assertCanCreateInDistrict,
  assertCanModifyRequest,
  assertCanViewRequest,
  assertWorkerInRequestDistrict,
  canModifyRequest,
  canViewRequest
} from './requests-access.helper';

function user(role: AdminRole, extra: Partial<JwtPayload> = {}): JwtPayload {
  return { id: 5, username: 'u', role, districtId: 1, workerId: null, fullName: 'Test', ...extra };
}

const ownDistrict = { districtId: 1, assignedWorkerId: 10 };
const otherDistrict = { districtId: 2, assignedWorkerId: 10 };

describe('requests-access.helper', () => {
  describe('review roles', () => {
    it('lets only leadership roles assign, verify and reject', () => {
      assert.deepStrictEqual(
        [...REQUEST_REVIEW_ROLES].sort(),
        [AdminRole.DISPATCHER, AdminRole.MANAGER, AdminRole.SUPERADMIN].sort()
      );
      assert.ok(!REQUEST_REVIEW_ROLES.includes(AdminRole.DRIVER));
      assert.ok(!REQUEST_REVIEW_ROLES.includes(AdminRole.INSPECTOR));
    });
  });

  describe('canViewRequest', () => {
    it('lets SuperAdmin and the dashboard service (no district) see every district', () => {
      const service = user(AdminRole.SUPERADMIN, { id: 0, districtId: null });
      assert.strictEqual(canViewRequest(otherDistrict, service), true);
    });

    it('limits other roles to their own district', () => {
      for (const role of [AdminRole.MANAGER, AdminRole.DISPATCHER, AdminRole.INSPECTOR, AdminRole.DRIVER]) {
        assert.strictEqual(canViewRequest(ownDistrict, user(role)), true, role);
        assert.strictEqual(canViewRequest(otherDistrict, user(role)), false, role);
      }
    });

    it('denies a non-SuperAdmin who has no district', () => {
      assert.strictEqual(canViewRequest(ownDistrict, user(AdminRole.MANAGER, { districtId: null })), false);
    });
  });

  describe('canModifyRequest', () => {
    it('lets a manager change requests of their district only', () => {
      assert.strictEqual(canModifyRequest(ownDistrict, user(AdminRole.MANAGER)), true);
      assert.strictEqual(canModifyRequest(otherDistrict, user(AdminRole.MANAGER)), false);
    });

    it('limits field staff linked to a worker to requests assigned to that worker', () => {
      const driver = user(AdminRole.DRIVER, { workerId: 10 });
      assert.strictEqual(canModifyRequest({ districtId: 1, assignedWorkerId: 10 }, driver), true);
      assert.strictEqual(canModifyRequest({ districtId: 1, assignedWorkerId: 11 }, driver), false);
      assert.strictEqual(canModifyRequest({ districtId: 1, assignedWorkerId: null }, driver), false);
    });

    it('falls back to the district for field staff without a linked worker', () => {
      const inspector = user(AdminRole.INSPECTOR, { workerId: null });
      assert.strictEqual(canModifyRequest({ districtId: 1, assignedWorkerId: 99 }, inspector), true);
    });
  });

  describe('assertions', () => {
    it('throw Forbidden outside the allowed scope', () => {
      assert.throws(() => assertCanViewRequest(otherDistrict, user(AdminRole.MANAGER)), ForbiddenException);
      assert.throws(() => assertCanModifyRequest(otherDistrict, user(AdminRole.DISPATCHER)), ForbiddenException);
      assert.doesNotThrow(() => assertCanModifyRequest(ownDistrict, user(AdminRole.DISPATCHER)));
    });

    it('refuses a worker from another district', () => {
      assert.throws(() => assertWorkerInRequestDistrict(ownDistrict, { districtId: 2 }), ForbiddenException);
      assert.doesNotThrow(() => assertWorkerInRequestDistrict(ownDistrict, { districtId: 1 }));
    });

    it('lets a manager create only in their own district', () => {
      assert.doesNotThrow(() => assertCanCreateInDistrict(1, user(AdminRole.MANAGER)));
      assert.throws(() => assertCanCreateInDistrict(2, user(AdminRole.MANAGER)), ForbiddenException);
      assert.throws(
        () => assertCanCreateInDistrict(1, user(AdminRole.DISPATCHER, { districtId: null })),
        ForbiddenException
      );
      assert.doesNotThrow(() => assertCanCreateInDistrict(7, user(AdminRole.SUPERADMIN, { districtId: null })));
    });
  });
});
