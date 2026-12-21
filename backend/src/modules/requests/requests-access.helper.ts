import { ForbiddenException } from '@nestjs/common';
import { AdminRole } from '../../database/entities/admin.entity';
import { JwtPayload } from '../auth/types/jwt-payload.type';

type ScopedRequest = { districtId: number; assignedWorkerId?: number | null };
type ScopedWorker = { districtId: number };

/** Roles that assign work and accept or reject finished work. */
export const REQUEST_REVIEW_ROLES = [AdminRole.SUPERADMIN, AdminRole.MANAGER, AdminRole.DISPATCHER];

const FIELD_ROLES: AdminRole[] = [AdminRole.INSPECTOR, AdminRole.DRIVER];

/** SuperAdmin sees every district; everyone else only their own. */
export function canViewRequest(request: ScopedRequest, user: JwtPayload): boolean {
  if (user.role === AdminRole.SUPERADMIN) return true;
  return user.districtId != null && request.districtId === user.districtId;
}

/**
 * Changing a request needs the same district. Field staff linked to a worker may
 * only act on requests that are assigned to that worker.
 */
export function canModifyRequest(request: ScopedRequest, user: JwtPayload): boolean {
  if (!canViewRequest(request, user)) return false;
  if (user.role !== AdminRole.SUPERADMIN && FIELD_ROLES.includes(user.role) && user.workerId) {
    return request.assignedWorkerId === user.workerId;
  }
  return true;
}

export function assertCanViewRequest(request: ScopedRequest, user: JwtPayload): void {
  if (!canViewRequest(request, user)) {
    throw new ForbiddenException('Bu tumanning murojaatlariga kirish huquqingiz yo‘q');
  }
}

export function assertCanModifyRequest(request: ScopedRequest, user: JwtPayload): void {
  if (!canModifyRequest(request, user)) {
    throw new ForbiddenException('Bu murojaat ustida amal bajarish huquqingiz yo‘q');
  }
}

/** A worker may only be given requests from their own district. */
export function assertWorkerInRequestDistrict(request: ScopedRequest, worker: ScopedWorker): void {
  if (request.districtId !== worker.districtId) {
    throw new ForbiddenException('Xodim murojaat tumaniga tegishli emas');
  }
}

/** A non-SuperAdmin may only create requests in their own district. */
export function assertCanCreateInDistrict(districtId: number, user: JwtPayload): void {
  if (user.role === AdminRole.SUPERADMIN) return;
  if (user.districtId == null || districtId !== user.districtId) {
    throw new ForbiddenException('Faqat o‘z tumaningizda murojaat yarata olasiz');
  }
}
