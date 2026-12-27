import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { countByMahalla, toChartSlices } from './mahalla-counts';

const rows = [
  { districtId: 1, districtName: 'Davlatobod', mahalla: null, typed: 'gulshan mfy ', total: '1' },
  { districtId: 1, districtName: 'Davlatobod', mahalla: 'Gulshan MFY', typed: null, total: '2', active: '2' },
  { districtId: 1, districtName: 'Davlatobod', mahalla: 'Gulshan MFY', typed: 'Gulshan', total: '1', completed: '1' },
  { districtId: 2, districtName: 'Chust', mahalla: 'Gulshan MFY', typed: null, total: '1' },
  { districtId: 2, districtName: 'Chust', mahalla: null, typed: null, total: '4' }
];

describe('countByMahalla', () => {
  it('counts one mahalla once, however its name was written', () => {
    assert.deepStrictEqual(countByMahalla(rows), [
      { mahallaId: null, name: 'Boshqa', districtName: 'Chust', total: 4, active: 0, completed: 0 },
      { mahallaId: null, name: 'Gulshan MFY', districtName: 'Davlatobod', total: 4, active: 2, completed: 1 },
      { mahallaId: null, name: 'Gulshan MFY', districtName: 'Chust', total: 1, active: 0, completed: 0 }
    ]);
  });

  it('says which mahalla of the district each count belongs to', () => {
    const known = [{ id: 11, districtId: 1, name: 'Gulshan' }, { id: 22, districtId: 2, name: 'Gulshan MFY' }];
    assert.deepStrictEqual(
      countByMahalla(rows, known).map((count) => count.mahallaId),
      [null, 11, 22]
    );
  });

  it('names the district only where two of them share a name', () => {
    assert.deepStrictEqual(toChartSlices(countByMahalla(rows)), [
      { name: 'Boshqa', value: 4 },
      { name: 'Gulshan MFY (Davlatobod)', value: 4 },
      { name: 'Gulshan MFY (Chust)', value: 1 }
    ]);
  });
});
