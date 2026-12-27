import { Repository } from 'typeorm';
import { RequestEntity } from '../../database/entities/request.entity';
import { DistrictEntity } from '../../database/entities/district.entity';
import { AdminRole } from '../../database/entities/admin.entity';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { countByMahalla, toChartSlices } from './mahalla-counts';
import { createdWithin, parseDateRange, tashkentDay, trendDays } from './date-range';

export async function computeDashboardStats(
  requestRepo: Repository<RequestEntity>,
  districtRepo: Repository<DistrictEntity>,
  user?: JwtPayload | null,
  selectedDistrictId?: number,
  startDate?: string,
  endDate?: string
) {
  const districtId =
    user && (user.role === AdminRole.DISPATCHER || user.role === AdminRole.MANAGER) && user.districtId
      ? user.districtId
      : selectedDistrictId;

  const range = parseDateRange(startDate, endDate);
  const period = createdWithin(range);

  const qb = requestRepo.createQueryBuilder('r');
  if (districtId) qb.where('r.district_id = :districtId', { districtId });
  qb.andWhere(period.condition, period.params);

  const [countsRaw, avgResRaw] = await Promise.all([
    qb
      .select('COUNT(*)', 'total')
      .addSelect("COUNT(CASE WHEN r.status = 'new' THEN 1 END)", 'new')
      .addSelect("COUNT(CASE WHEN r.status = 'in_progress' THEN 1 END)", 'in_progress')
      .addSelect("COUNT(CASE WHEN r.status = 'submitted' THEN 1 END)", 'submitted')
      .addSelect("COUNT(CASE WHEN r.status = 'completed' THEN 1 END)", 'completed')
      .addSelect("COUNT(CASE WHEN r.status = 'rejected' THEN 1 END)", 'rejected')
      .getRawOne(),
    requestRepo
      .createQueryBuilder('r')
      .select("AVG(EXTRACT(EPOCH FROM (COALESCE(r.completed_at, r.updated_at) - r.created_at)) / 3600)", 'avgHours')
      .where("r.status = 'completed'")
      .andWhere(districtId ? 'r.district_id = :districtId' : '1=1', { districtId })
      .andWhere(period.condition, period.params)
      .getRawOne()
  ]);

  const total = Number(countsRaw?.total || 0);
  const newCount = Number(countsRaw?.new || 0);
  const inProgressCount = Number(countsRaw?.in_progress || 0);
  const submittedCount = Number(countsRaw?.submitted || 0);
  const completedCount = Number(countsRaw?.completed || 0);
  const rejectedCount = Number(countsRaw?.rejected || 0);
  const avgResolutionHours = avgResRaw?.avgHours ? Number(Number(avgResRaw.avgHours).toFixed(1)) : 0;

  const monthsUz = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
  const days = trendDays(range);
  const dateList = days.map((date) => ({ date, dateLabel: `${Number(date.slice(8, 10))} ${monthsUz[Number(date.slice(5, 7)) - 1]}` }));
  const createdDay = "TO_CHAR(r.created_at AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD')";

  const dailyQb = requestRepo
    .createQueryBuilder('r')
    .select(createdDay, 'date')
    .addSelect('COUNT(*)', 'total')
    .addSelect("COUNT(CASE WHEN r.status = 'completed' THEN 1 END)", 'completed')
    .addSelect("COUNT(CASE WHEN r.status IN ('new', 'in_progress', 'submitted') THEN 1 END)", 'active')
    .where(districtId ? 'r.district_id = :districtId' : '1=1', { districtId });

  dailyQb.andWhere(period.condition, period.params);
  // Without a chosen start, only the days on the chart are read.
  if (!range.start) dailyQb.andWhere('r.created_at >= :since', { since: new Date(`${days[0] ?? tashkentDay(new Date())}T00:00:00+05:00`) });

  const dailyRaw = await dailyQb.groupBy(createdDay).orderBy('date', 'ASC').getRawMany();
  const rawMap = new Map<string, { total: number; completed: number; active: number }>();
  dailyRaw.forEach((row) => {
    rawMap.set(row.date, { total: Number(row.total || 0), completed: Number(row.completed || 0), active: Number(row.active || 0) });
  });

  const dailyTrend = dateList.map((d) => {
    const found = rawMap.get(d.date);
    return { date: d.date, dateLabel: d.dateLabel, total: found?.total || 0, completed: found?.completed || 0, active: found?.active || 0 };
  });

  const mahallaQb = requestRepo
    .createQueryBuilder('r')
    .leftJoin('r.mahalla', 'm')
    .leftJoin('r.district', 'd')
    .select('r.district_id', 'districtId')
    .addSelect('d.name', 'districtName')
    .addSelect('m.name', 'mahalla')
    .addSelect('r.mahalla_name', 'typed')
    .addSelect('COUNT(*)', 'total')
    .where(districtId ? 'r.district_id = :districtId' : '1=1', { districtId });

  mahallaQb.andWhere(period.condition, period.params);

  const mahallaRaw = await mahallaQb.groupBy('r.district_id').addGroupBy('d.name').addGroupBy('m.name').addGroupBy('r.mahalla_name').getRawMany();
  const mahallaBreakdown = toChartSlices(countByMahalla(mahallaRaw)).slice(0, 10);

  const wasteQb = requestRepo
    .createQueryBuilder('r')
    .select("COALESCE(r.waste_type, 'maishiy')", 'wasteType')
    .addSelect('COUNT(*)', 'cnt')
    .where(districtId ? 'r.district_id = :districtId' : '1=1', { districtId });

  wasteQb.andWhere(period.condition, period.params);

  const wasteRaw = await wasteQb.groupBy("COALESCE(r.waste_type, 'maishiy')").getRawMany();
  const wasteCounts: Record<string, number> = { maishiy: 0, qurilish: 0, xazon: 0, katta_hajmli: 0, noqonuniy: 0 };
  let totalWasteCounted = 0;

  wasteRaw.forEach((row) => {
    const rawType = (row.wasteType || 'maishiy').toLowerCase().trim();
    const count = Number(row.cnt || 0);
    if (wasteCounts[rawType] !== undefined) wasteCounts[rawType] += count;
    else wasteCounts.maishiy += count;
    totalWasteCounted += count;
  });

  const categoryNames: Record<string, string> = {
    maishiy: 'Maishiy chiqindilar',
    qurilish: 'Qurilish chiqindilari',
    xazon: 'Xazon va shoxlar',
    katta_hajmli: 'Katta hajmli chiqindilar',
    noqonuniy: 'Noqonuniy tashlandiq'
  };

  let categoryList: Array<{ name: string; key: string; value: number; percent: number }> = [];
  if (totalWasteCounted > 0) {
    categoryList = Object.keys(wasteCounts)
      .filter((k) => wasteCounts[k] > 0)
      .map((k) => ({ key: k, name: categoryNames[k] || k, value: wasteCounts[k], percent: Math.round((wasteCounts[k] / totalWasteCounted) * 100) }))
      .sort((a, b) => b.value - a.value);
  }

  let districtBreakdown: Array<{ id: number; name: string; total: number; completed: number; active: number }> = [];
  if (!districtId) {
    const districts = await districtRepo.find({ where: { isActive: true }, order: { id: 'ASC' } });
    const districtStats = await requestRepo
      .createQueryBuilder('r')
      .select('r.district_id', 'districtId')
      .addSelect('COUNT(*)', 'total')
      .addSelect("COUNT(CASE WHEN r.status = 'completed' THEN 1 END)", 'completed')
      .addSelect("COUNT(CASE WHEN r.status IN ('new', 'in_progress', 'submitted') THEN 1 END)", 'active')
      .where(period.condition, period.params)
      .groupBy('r.district_id')
      .getRawMany();

    const map = new Map<number, { total: number; completed: number; active: number }>();
    districtStats.forEach((st) => {
      map.set(Number(st.districtId), { total: Number(st.total || 0), completed: Number(st.completed || 0), active: Number(st.active || 0) });
    });

    districtBreakdown = districts.map((d) => ({ id: d.id, name: d.name, ...(map.get(d.id) || { total: 0, completed: 0, active: 0 }) }));
  }

  return {
    overall: {
      total,
      new: newCount,
      inProgress: inProgressCount,
      submitted: submittedCount,
      completed: completedCount,
      rejected: rejectedCount,
      active: newCount + inProgressCount + submittedCount,
      avgResolutionHours
    },
    dailyTrend,
    mahallaBreakdown,
    districtBreakdown,
    categoryBreakdown: wasteCounts,
    categoryList
  };
}
