import { mahallaNameKey } from '../mahallas/mahalla-name';

/** One SQL group: requests of a district with the same linked mahalla and stored text. */
export interface MahallaGroupRow {
  districtId: number | string;
  districtName?: string | null;
  /** Name of the linked mahalla, if the request has one. */
  mahalla: string | null;
  /** Text stored on the request. */
  typed: string | null;
  total: string | number;
  active?: string | number;
  completed?: string | number;
}

export interface MahallaCount {
  /** The mahalla these requests belong to; null for a hand-typed name that matches none. */
  mahallaId: number | null;
  name: string;
  districtName: string;
  total: number;
  active: number;
  completed: number;
}

/**
 * One entry per mahalla, largest first. Requests from the website carry only the
 * mahalla id and bot requests may carry hand-typed text, so groups are joined on
 * the district and the normalised name. The linked mahalla's name is shown.
 */
export function countByMahalla(
  rows: MahallaGroupRow[],
  mahallas: { id: number; districtId: number; name: string }[] = []
): MahallaCount[] {
  const ids = new Map(mahallas.map((mahalla) => [`${mahalla.districtId}|${mahallaNameKey(mahalla.name)}`, mahalla.id]));
  const entries = new Map<string, MahallaCount & { linked: boolean }>();
  for (const row of rows) {
    const name = row.mahalla || row.typed?.trim() || 'Boshqa';
    const key = `${row.districtId}|${mahallaNameKey(name)}`;
    let entry = entries.get(key);
    if (!entry) {
      entry = { mahallaId: ids.get(key) ?? null, name, linked: !!row.mahalla, districtName: row.districtName || 'Nomalum', total: 0, active: 0, completed: 0 };
      entries.set(key, entry);
    } else if (!entry.linked && row.mahalla) {
      entry.name = row.mahalla;
      entry.linked = true;
    }
    entry.total += Number(row.total || 0);
    entry.active += Number(row.active || 0);
    entry.completed += Number(row.completed || 0);
  }
  return [...entries.values()]
    .map(({ linked: _linked, ...count }) => count)
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

/** For charts that show only a name: says the district when two districts share one. */
export function toChartSlices(counts: MahallaCount[]): { name: string; value: number }[] {
  const uses = new Map<string, number>();
  for (const count of counts) {
    const key = mahallaNameKey(count.name);
    uses.set(key, (uses.get(key) ?? 0) + 1);
  }
  return counts.map((count) => ({
    name: (uses.get(mahallaNameKey(count.name)) ?? 0) > 1 ? `${count.name} (${count.districtName})` : count.name,
    value: count.total
  }));
}
