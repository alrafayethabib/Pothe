import {
  ComplaintModel,
  DemandAggregateModel,
  PassengerCountModel,
  type AggregateGranularity,
  type IHourlyHistogramPoint,
} from '../models';

export interface RouteComplaintSummary {
  routeId: string;
  total: number;
  open: number;
  in_review: number;
  resolved: number;
}

export async function computeComplaintsByRoute(
  startDate?: Date,
  endDate?: Date
): Promise<RouteComplaintSummary[]> {
  const match: Record<string, unknown> = {
    routeId: { $exists: true, $nin: [null, ''] },
  };
  if (startDate || endDate) {
    match.createdAt = {
      ...(startDate ? { $gte: startDate } : {}),
      ...(endDate ? { $lt: endDate } : {}),
    };
  }

  return ComplaintModel.aggregate<RouteComplaintSummary>([
    { $match: match },
    {
      $group: {
        _id: '$routeId',
        total: { $sum: 1 },
        open: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
        in_review: { $sum: { $cond: [{ $eq: ['$status', 'in_review'] }, 1, 0] } },
        resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
      },
    },
    {
      $project: {
        _id: 0,
        routeId: '$_id',
        total: 1,
        open: 1,
        in_review: 1,
        resolved: 1,
      },
    },
    { $sort: { total: -1 } },
  ]);
}

function getGranularityLookback(granularity: AggregateGranularity, referenceDate: Date): Date {
  const msDay = 24 * 60 * 60 * 1000;
  switch (granularity) {
    case 'daily':
      return new Date(referenceDate.getTime() - 1 * msDay);
    case 'weekly':
      return new Date(referenceDate.getTime() - 7 * msDay);
    case 'monthly':
      return new Date(referenceDate.getTime() - 30 * msDay);
    case 'six_monthly':
      return new Date(referenceDate.getTime() - 180 * msDay);
    case 'yearly':
      return new Date(referenceDate.getTime() - 365 * msDay);
  }
}

function formatPeriodKey(granularity: AggregateGranularity, date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  if (granularity === 'daily') return `${y}-${m}-${d}`;
  if (granularity === 'weekly') {
    const startOfYear = new Date(Date.UTC(y, 0, 1));
    const dayOfYear = Math.floor((date.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
    const week = String(Math.floor(dayOfYear / 7) + 1).padStart(2, '0');
    return `${y}-W${week}`;
  }
  if (granularity === 'monthly') return `${y}-${m}`;
  if (granularity === 'six_monthly') return `${y}-H${date.getUTCMonth() < 6 ? '1' : '2'}`;
  return `${y}`;
}

export async function computeDemandRollup(params: {
  granularity: AggregateGranularity;
  routeId?: string;
  checkpointId?: string;
  startDate?: Date;
  endDate?: Date;
}) {
  const endDate = params.endDate ?? new Date();
  const startDate = params.startDate ?? getGranularityLookback(params.granularity, endDate);

  const match: Record<string, unknown> = {
    status: { $ne: 'voided' },
    recordedAt: { $gte: startDate, $lt: endDate },
  };
  if (params.routeId && params.routeId !== 'all') match.routeId = params.routeId;
  if (params.checkpointId && params.checkpointId !== 'all')
    match.checkpointId = params.checkpointId;

  const [summaryRows, hourlyRows, complaintsByRoute] = await Promise.all([
    PassengerCountModel.aggregate<{
      _id: { routeId: string; checkpointId: string };
      checkpointName: string;
      totalSitting: number;
      totalStanding: number;
      totalPassengers: number;
      countSamples: number;
      trips: string[];
      anomalyCount: number;
      avgOccupancyPercent: number;
    }>([
      { $match: match },
      {
        $group: {
          _id: { routeId: '$routeId', checkpointId: '$checkpointId' },
          checkpointName: { $first: '$checkpointName' },
          totalSitting: { $sum: '$sitting' },
          totalStanding: { $sum: '$standing' },
          totalPassengers: { $sum: '$total' },
          countSamples: { $sum: 1 },
          trips: { $addToSet: '$tripId' },
          anomalyCount: { $sum: { $cond: ['$anomaly', 1, 0] } },
          avgOccupancyPercent: { $avg: '$capacityPercent' },
        },
      },
    ]),
    PassengerCountModel.aggregate<{
      _id: { routeId: string; checkpointId: string; hour: number };
      avgSitting: number;
      avgStanding: number;
      totalPassengers: number;
      avgOccupancyPercent: number;
    }>([
      { $match: match },
      {
        $group: {
          _id: {
            routeId: '$routeId',
            checkpointId: '$checkpointId',
            hour: { $hour: '$recordedAt' },
          },
          avgSitting: { $avg: '$sitting' },
          avgStanding: { $avg: '$standing' },
          totalPassengers: { $sum: '$total' },
          avgOccupancyPercent: { $avg: '$capacityPercent' },
        },
      },
      { $sort: { '_id.hour': 1 } },
    ]),
    computeComplaintsByRoute(startDate, endDate),
  ]);

  const complaintMap = new Map(complaintsByRoute.map((c) => [c.routeId, c.total]));
  const hourlyMap = new Map<string, IHourlyHistogramPoint[]>();

  for (const h of hourlyRows) {
    const k = `${h._id.routeId}:${h._id.checkpointId}`;
    const list = hourlyMap.get(k) ?? [];
    list.push({
      hour: `${String(h._id.hour).padStart(2, '0')}:00`,
      avgSitting: Math.round(h.avgSitting),
      avgStanding: Math.round(h.avgStanding),
      totalPassengers: h.totalPassengers,
      avgOccupancyPercent: Math.round(h.avgOccupancyPercent),
    });
    hourlyMap.set(k, list);
  }

  const periodKey = formatPeriodKey(params.granularity, endDate);
  const documents = summaryRows.map((row) => {
    const histogram = hourlyMap.get(`${row._id.routeId}:${row._id.checkpointId}`) ?? [];
    let peakHour = '08:00';
    let peakVal = -1;
    for (const point of histogram) {
      if (point.totalPassengers > peakVal) {
        peakVal = point.totalPassengers;
        peakHour = point.hour;
      }
    }

    return {
      granularity: params.granularity,
      periodKey,
      routeId: row._id.routeId,
      checkpointId: row._id.checkpointId,
      checkpointName: row.checkpointName,
      totalSitting: row.totalSitting,
      totalStanding: row.totalStanding,
      totalPassengers: row.totalPassengers,
      countSamples: row.countSamples,
      tripCount: row.trips.length,
      anomalyCount: row.anomalyCount,
      avgOccupancyPercent: Number(row.avgOccupancyPercent.toFixed(1)),
      peakHour,
      complaintCount: complaintMap.get(row._id.routeId) ?? 0,
      hourlyHistogram: histogram,
      computedAt: endDate,
    };
  });

  // Also emit a route-wide 'all' rollup per routeId (or system-wide if data exists)
  const byRouteTotals = new Map<
    string,
    {
      totalSitting: number;
      totalStanding: number;
      totalPassengers: number;
      countSamples: number;
      tripCount: number;
      anomalyCount: number;
      weightedOccupancySum: number;
      hourlyAcc: Map<
        string,
        { sit: number; stand: number; total: number; occSum: number; n: number }
      >;
    }
  >();

  for (const doc of documents) {
    const agg = byRouteTotals.get(doc.routeId) ?? {
      totalSitting: 0,
      totalStanding: 0,
      totalPassengers: 0,
      countSamples: 0,
      tripCount: 0,
      anomalyCount: 0,
      weightedOccupancySum: 0,
      hourlyAcc: new Map(),
    };
    agg.totalSitting += doc.totalSitting;
    agg.totalStanding += doc.totalStanding;
    agg.totalPassengers += doc.totalPassengers;
    agg.countSamples += doc.countSamples;
    agg.tripCount += doc.tripCount;
    agg.anomalyCount += doc.anomalyCount;
    agg.weightedOccupancySum += doc.avgOccupancyPercent * doc.countSamples;
    for (const hp of doc.hourlyHistogram) {
      const ha = agg.hourlyAcc.get(hp.hour) ?? { sit: 0, stand: 0, total: 0, occSum: 0, n: 0 };
      ha.sit += hp.avgSitting;
      ha.stand += hp.avgStanding;
      ha.total += hp.totalPassengers;
      ha.occSum += hp.avgOccupancyPercent;
      ha.n += 1;
      agg.hourlyAcc.set(hp.hour, ha);
    }
    byRouteTotals.set(doc.routeId, agg);
  }

  for (const [routeId, agg] of byRouteTotals.entries()) {
    const histogram: IHourlyHistogramPoint[] = Array.from(agg.hourlyAcc.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([hour, v]) => ({
        hour,
        avgSitting: Math.round(v.sit / v.n),
        avgStanding: Math.round(v.stand / v.n),
        totalPassengers: v.total,
        avgOccupancyPercent: Math.round(v.occSum / v.n),
      }));
    let peakHour = '08:00';
    let peakVal = -1;
    for (const point of histogram) {
      if (point.totalPassengers > peakVal) {
        peakVal = point.totalPassengers;
        peakHour = point.hour;
      }
    }

    documents.push({
      granularity: params.granularity,
      periodKey,
      routeId,
      checkpointId: 'all',
      checkpointName: 'All Checkpoints',
      totalSitting: agg.totalSitting,
      totalStanding: agg.totalStanding,
      totalPassengers: agg.totalPassengers,
      countSamples: agg.countSamples,
      tripCount: agg.tripCount,
      anomalyCount: agg.anomalyCount,
      avgOccupancyPercent:
        agg.countSamples > 0 ? Number((agg.weightedOccupancySum / agg.countSamples).toFixed(1)) : 0,
      peakHour,
      complaintCount: complaintMap.get(routeId) ?? 0,
      hourlyHistogram: histogram,
      computedAt: endDate,
    });
  }

  return documents;
}

/**
 * Idempotent Cron rollup job writing daily, weekly, monthly, six_monthly, and yearly buckets
 * into demandAggregates using unique filter bulkWrite upserts.
 */
export async function runIdempotentDemandRollup(referenceDate: Date = new Date()) {
  const granularities: AggregateGranularity[] = [
    'daily',
    'weekly',
    'monthly',
    'six_monthly',
    'yearly',
  ];
  const summary: Array<{ granularity: AggregateGranularity; upsertedOrUpdated: number }> = [];

  for (const granularity of granularities) {
    const docs = await computeDemandRollup({ granularity, endDate: referenceDate });
    if (docs.length > 0) {
      await DemandAggregateModel.bulkWrite(
        docs.map((doc) => ({
          updateOne: {
            filter: {
              granularity: doc.granularity,
              routeId: doc.routeId,
              checkpointId: doc.checkpointId,
              periodKey: doc.periodKey,
            },
            update: { $set: doc },
            upsert: true,
          },
        }))
      );
    }
    summary.push({ granularity, upsertedOrUpdated: docs.length });
  }

  return summary;
}
