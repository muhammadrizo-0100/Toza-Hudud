import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  executeAssignWorker,
  executeRejectWork,
  executeSubmitWork,
  executeVerifyWork
} from './requests-workflow.helper';
import { RequestEntity, RequestStatus } from '../../database/entities/request.entity';
import { WorkerEntity } from '../../database/entities/worker.entity';

function harness(status: RequestStatus) {
  const request = { id: 5, districtId: 1, status, assignedWorkerId: 3 };
  const saved: object[] = [];
  const locks: unknown[] = [];
  const manager = {
    findOne: async (entity: unknown, options: { lock?: unknown }) => {
      if (entity !== RequestEntity) return null;
      locks.push(options.lock);
      return request;
    },
    create: (_entity: unknown, row: object) => row,
    save: async (row: object) => {
      saved.push(row);
      return row;
    }
  };
  const dataSource = { transaction: (run: (m: typeof manager) => unknown) => run(manager) };
  return { dataSource: dataSource as unknown as DataSource, request, saved, locks };
}

const worker = { id: 4, districtId: 1, adminId: null } as unknown as WorkerEntity;
const { NEW, IN_PROGRESS, SUBMITTED, COMPLETED, REJECTED } = RequestStatus;

const actions: { name: string; from: RequestStatus[]; run: (source: DataSource) => Promise<unknown> }[] = [
  { name: 'assign', from: [NEW, IN_PROGRESS, REJECTED], run: (source) => executeAssignWorker(source, 5, worker) },
  { name: 'submit', from: [NEW, IN_PROGRESS, REJECTED], run: (source) => executeSubmitWork(source, 5, '/uploads/a.jpg') },
  { name: 'verify', from: [SUBMITTED], run: (source) => executeVerifyWork(source, 5) },
  { name: 'reject', from: [NEW, IN_PROGRESS, SUBMITTED], run: (source) => executeRejectWork(source, 5, 'sabab') }
];

describe('request status changes', () => {
  for (const action of actions) {
    for (const status of Object.values(RequestStatus)) {
      const allowed = action.from.includes(status);
      it(`${allowed ? 'allows' : 'refuses'} ${action.name} when the request is ${status}`, async () => {
        const { dataSource, request, saved } = harness(status);
        if (allowed) {
          await action.run(dataSource);
          return;
        }
        await assert.rejects(action.run(dataSource), BadRequestException);
        assert.strictEqual(request.status, status);
        assert.strictEqual(saved.length, 0);
      });
    }

    it(`locks the request row before ${action.name} decides`, async () => {
      const { dataSource, locks } = harness(action.from[0]);
      await action.run(dataSource);
      assert.deepStrictEqual(locks, [{ mode: 'pessimistic_write' }]);
    });
  }
});
