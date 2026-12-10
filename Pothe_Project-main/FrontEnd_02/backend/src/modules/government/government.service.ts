import crypto from 'crypto';
import type { z } from 'zod';
import {
  computeComplaintsByRoute,
  computeDemandRollup,
  runIdempotentDemandRollup,
} from '../../db/aggregations';
import { buildPaginationMeta } from '../../lib/pagination';
import type { AuthenticatedUser } from '../../middleware/auth';
import {
  AuditLogModel,
  BusModel,
  ComplaintModel,
  DemandAggregateModel,
  NotificationModel,
  PassengerCountModel,
  RouteSubscriptionModel,
} from '../../models';
import { formatCountDto } from '../counts/count.service';
import type {
  auditLogsQuerySchema,
  demandReportQuerySchema,
  exportReportQuerySchema,
  govAlertSchema,
} from './government.schema';

export async function runScheduledReportAggregation() {
  return runIdempotentDemandRollup(new Date());
}

export async function getGovernmentOverview() {
  const [totalBuses, activeBuses, recentCounts, totalCounts, geofencedCounts, anomalyCounts] =
    await Promise.all([
      BusModel.countDocuments({}),
      BusModel.countDocuments({ status: 'active' }),
      PassengerCountModel.find({ status: { $ne: 'voided' } })
        .sort({ recordedAt: -1 })
        .limit(10)
        .lean(),
      PassengerCountModel.countDocuments({ status: { $ne: 'voided' } }),
      PassengerCountModel.countDocuments({ status: { $ne: 'voided' }, geofenceVerified: true }),
      PassengerCountModel.countDocuments({ status: { $ne: 'voided' }, anomaly: true }),
    ]);

  const avgCapacityAgg = await PassengerCountModel.aggregate<{ avgCap: number; totalPax: number }>([
    { $match: { status: { $ne: 'voided' } } },
    {
      $group: {
        _id: null,
        avgCap: { $avg: '$capacityPercent' },
        totalPax: { $sum: '$total' },
      },
    },
  ]);

  const bottlenecks = await PassengerCountModel.aggregate<{
    _id: string;
    avgCap: number;
    avgStanding: number;
  }>([
    { $match: { status: { $ne: 'voided' } } },
    {
      $group: {
        _id: '$checkpointName',
        avgCap: { $avg: '$capacityPercent' },
        avgStanding: { $avg: '$standing' },
      },
    },
    { $match: { avgCap: { $gte: 80 } } },
    { $sort: { avgCap: -1 } },
    { $limit: 5 },
  ]);

  return {
    kpis: {
      activeBusesTracked: activeBuses,
      totalRegisteredBuses: totalBuses,
      totalRecordedPassengers: avgCapacityAgg[0]?.totalPax ?? 0,
      networkCapacityLoadPercent: Number((avgCapacityAgg[0]?.avgCap ?? 0).toFixed(1)),
      geofenceAuditRatePercent:
        totalCounts > 0 ? Number(((geofencedCounts / totalCounts) * 100).toFixed(1)) : 100,
      flaggedAnomalies: anomalyCounts,
    },
    liveFeed: recentCounts.map((c) => formatCountDto(c)),
    bottlenecks: bottlenecks.map((b) => ({
      checkpointName: b._id,
      capacityPercent: Math.round(b.avgCap),
      avgStanding: Math.round(b.avgStanding),
      severity: b.avgCap >= 95 ? 'critical' : 'warning',
    })),
  };
}

export async function getDemandReports(query: z.infer<typeof demandReportQuerySchema>) {
  const filter: Record<string, unknown> = {
    granularity: query.period,
    checkpointId: query.checkpointId ?? 'all',
  };
  if (query.routeId) filter.routeId = query.routeId;

  const snapshots = await DemandAggregateModel.find(filter)
    .sort({ periodKey: -1 })
    .limit(20)
    .lean();

  const maxAgeMs = 60 * 60 * 1000;
  if (snapshots.length > 0 && Date.now() - new Date(snapshots[0].computedAt).getTime() < maxAgeMs) {
    return {
      period: query.period,
      source: 'snapshot',
      generatedAt: snapshots[0].computedAt,
      periodicDemand: snapshots.map((s) => ({
        name: s.routeId === 'all' ? s.periodKey : `${s.routeId} (${s.periodKey})`,
        routeId: s.routeId,
        passengers: s.totalPassengers,
        trips: s.tripCount,
        congestionIndex: Math.round(s.avgOccupancyPercent),
        peakHour: s.peakHour,
        complaintCount: s.complaintCount,
      })),
      hourlyDemand: snapshots[0].hourlyHistogram.map((h) => ({
        checkpointName: snapshots[0].checkpointName ?? 'All Checkpoints',
        hour: h.hour,
        avgSitting: h.avgSitting,
        avgStanding: h.avgStanding,
        totalPassengers: h.totalPassengers,
        capacityUtilization: h.avgOccupancyPercent,
      })),
    };
  }

  const liveDocs = await computeDemandRollup({
    granularity: query.period,
    routeId: query.routeId,
    checkpointId: query.checkpointId,
  });

  const targetList = query.checkpointId
    ? liveDocs
    : liveDocs.filter((d) => d.checkpointId === 'all');

  const firstHistogram = targetList[0]?.hourlyHistogram ?? [];

  return {
    period: query.period,
    source: 'live_aggregation',
    generatedAt: new Date(),
    periodicDemand: targetList.map((d) => ({
      name: `${d.routeId} (${d.periodKey})`,
      routeId: d.routeId,
      passengers: d.totalPassengers,
      trips: d.tripCount,
      congestionIndex: Math.round(d.avgOccupancyPercent),
      peakHour: d.peakHour,
      complaintCount: d.complaintCount,
    })),
    hourlyDemand: firstHistogram.map((h) => ({
      checkpointName: targetList[0]?.checkpointName ?? 'All Checkpoints',
      hour: h.hour,
      avgSitting: h.avgSitting,
      avgStanding: h.avgStanding,
      totalPassengers: h.totalPassengers,
      capacityUtilization: h.avgOccupancyPercent,
    })),
  };
}

export async function getComplaintReports() {
  const [byStatus, byCategory, byCompany, byRoute] = await Promise.all([
    ComplaintModel.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    ComplaintModel.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    ComplaintModel.aggregate<{ _id: string; count: number }>([
      { $match: { company: { $exists: true, $ne: null } } },
      { $group: { _id: '$company', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    computeComplaintsByRoute(),
  ]);

  return {
    byStatus: byStatus.map((s) => ({ status: s._id, count: s.count })),
    byCategory: byCategory.map((c) => ({ category: c._id, count: c.count })),
    byCompany: byCompany.map((c) => ({ company: c._id, count: c.count })),
    byRoute,
  };
}

export async function getOperatorOverview() {
  const [busStats, complaintStats, anomalyStats, recentAnomalies] = await Promise.all([
    BusModel.aggregate<{
      _id: string;
      registeredBuses: number;
      activeToday: number;
    }>([
      {
        $group: {
          _id: '$company',
          registeredBuses: { $sum: 1 },
          activeToday: {
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] },
          },
        },
      },
      { $sort: { registeredBuses: -1 } },
    ]),
    ComplaintModel.aggregate<{ _id: string; totalComplaints: number }>([
      { $match: { company: { $exists: true, $ne: null } } },
      { $group: { _id: '$company', totalComplaints: { $sum: 1 } } },
    ]),
    PassengerCountModel.aggregate<{
      _id: string;
      totalCounts: number;
      geofenceOk: number;
      anomalyCount: number;
    }>([
      { $match: { status: { $ne: 'voided' } } },
      {
        $group: {
          _id: '$company',
          totalCounts: { $sum: 1 },
          geofenceOk: { $sum: { $cond: ['$geofenceVerified', 1, 0] } },
          anomalyCount: { $sum: { $cond: ['$anomaly', 1, 0] } },
        },
      },
    ]),
    PassengerCountModel.find({ anomaly: true, status: { $ne: 'voided' } })
      .sort({ recordedAt: -1 })
      .limit(10)
      .lean(),
  ]);

  const complaintMap = new Map(complaintStats.map((c) => [c._id, c.totalComplaints]));
  const countMap = new Map(anomalyStats.map((a) => [a._id, a]));

  const operators = busStats.map((b) => {
    const cStats = countMap.get(b._id);
    const totalComplaints = complaintMap.get(b._id) ?? 0;
    const geofenceRate =
      cStats && cStats.totalCounts > 0
        ? Math.round((cStats.geofenceOk / cStats.totalCounts) * 100)
        : 95;
    const complianceRate = Math.max(50, Math.min(100, geofenceRate - totalComplaints * 2));

    return {
      company: b._id,
      registeredBuses: b.registeredBuses,
      activeToday: b.activeToday,
      onTimePunctuality: geofenceRate,
      complianceRate,
      totalComplaints,
      anomalyCounts: cStats?.anomalyCount ?? 0,
    };
  });

  return {
    operators,
    anomalies: recentAnomalies.map((a) => formatCountDto(a)),
  };
}

export async function getAuditLogs(query: z.infer<typeof auditLogsQuerySchema>) {
  const filter: Record<string, unknown> = {};
  if (query.action) filter.action = query.action;
  if (query.targetType) filter.entityType = query.targetType;
  if (query.actorUid) filter.actorUid = query.actorUid;

  const sortDir = query.sortOrder === 'asc' ? 1 : -1;
  const [items, total] = await Promise.all([
    AuditLogModel.find(filter)
      .sort({ createdAt: sortDir })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    AuditLogModel.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(query.page, query.limit, total),
  };
}

function escapeCsvField(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportReport(
  user: AuthenticatedUser,
  query: z.infer<typeof exportReportQuerySchema>
) {
  let rows: Record<string, unknown>[] = [];

  if (query.type === 'demand') {
    if (user.role === 'bus_owner') {
      const counts = await PassengerCountModel.find({
        ownerId: user.uid,
        status: { $ne: 'voided' },
      })
        .sort({ recordedAt: -1 })
        .limit(500)
        .lean();
      rows = counts.map((c) => ({
        entryId: c.entryId,
        plate: c.plate,
        checkpointName: c.checkpointName,
        sitting: c.sitting,
        standing: c.standing,
        total: c.total,
        anomaly: c.anomaly,
        recordedAt: new Date(c.recordedAt).toISOString(),
      }));
    } else {
      const docs = await computeDemandRollup({ granularity: query.period });
      rows = docs.map((d) => ({
        granularity: d.granularity,
        periodKey: d.periodKey,
        routeId: d.routeId,
        checkpointId: d.checkpointId,
        totalPassengers: d.totalPassengers,
        tripCount: d.tripCount,
        avgOccupancyPercent: d.avgOccupancyPercent,
        peakHour: d.peakHour,
        complaintCount: d.complaintCount,
      }));
    }
  } else if (query.type === 'complaints') {
    const filter = user.role === 'bus_owner' ? { ownerId: user.uid } : {};
    const complaints = await ComplaintModel.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    rows = complaints.map((c) => ({
      complaintId: c.complaintId,
      targetType: c.targetType,
      targetName: c.targetName,
      category: c.category,
      status: c.status,
      company: c.company ?? '',
      createdAt: c.createdAt ? new Date(c.createdAt).toISOString() : '',
    }));
  } else {
    const ops = await getOperatorOverview();
    rows = ops.operators as unknown as Record<string, unknown>[];
  }

  if (query.format === 'csv') {
    const headers = rows.length > 0 ? Object.keys(rows[0]) : ['message'];
    const csvLines = [headers.join(',')];
    for (const r of rows) {
      csvLines.push(headers.map((h) => escapeCsvField(r[h])).join(','));
    }
    return { format: 'csv' as const, content: csvLines.join('\n') };
  }

  return { format: 'json' as const, content: rows };
}

export async function publishRouteAlert(input: z.infer<typeof govAlertSchema>) {
  const subs = await RouteSubscriptionModel.find({
    routeId: input.routeId,
    isEnabled: true,
  }).lean();

  if (subs.length === 0) {
    return { createdCount: 0 };
  }

  const docs = subs.map((s) => ({
    notificationId: `notif-${crypto.randomUUID().slice(0, 10)}`,
    userId: s.userId,
    type: input.type,
    title: input.title,
    titleBn: input.titleBn ?? input.title,
    message: input.message,
    messageBn: input.messageBn ?? input.message,
    isUnread: true,
    etaPill: input.etaPill,
    routeId: input.routeId,
  }));

  await NotificationModel.insertMany(docs);
  return { createdCount: docs.length };
}
