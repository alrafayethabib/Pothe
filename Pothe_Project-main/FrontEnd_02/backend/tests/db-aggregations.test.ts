import { describe, expect, it } from 'vitest';
import {
  computeComplaintsByRoute,
  computeDemandRollup,
  runIdempotentDemandRollup,
} from '../src/db/aggregations';
import { seedDatabaseData } from '../src/db/seed/seedData';
import { DemandAggregateModel, PassengerCountModel } from '../src/models';

describe('Demand & Complaint Aggregation Pipelines across 6-Month Seeded Data', () => {
  it('computes accurate weekly, monthly, six_monthly, and yearly rollups, peak hour, occupancy, and complaints per route', async () => {
    const seedSummary = await seedDatabaseData();
    expect(seedSummary.buses).toBe(20);
    expect(seedSummary.passengerCounts).toBe(716); // 179 full past days * 4 samples/day

    // Verify daily, weekly, monthly, six_monthly, yearly counts
    const [weeklyDocs, monthlyDocs, sixMonthDocs, yearlyDocs, complaintsByRoute] =
      await Promise.all([
        computeDemandRollup({ granularity: 'weekly', routeId: 'route-7', checkpointId: 'all' }),
        computeDemandRollup({ granularity: 'monthly', routeId: 'route-7', checkpointId: 'all' }),
        computeDemandRollup({
          granularity: 'six_monthly',
          routeId: 'route-7',
          checkpointId: 'all',
        }),
        computeDemandRollup({ granularity: 'yearly', routeId: 'route-7', checkpointId: 'all' }),
        computeComplaintsByRoute(),
      ]);

    const weeklyAll = weeklyDocs.find((d) => d.routeId === 'route-7' && d.checkpointId === 'all');
    const monthlyAll = monthlyDocs.find((d) => d.routeId === 'route-7' && d.checkpointId === 'all');
    const sixMonthAll = sixMonthDocs.find(
      (d) => d.routeId === 'route-7' && d.checkpointId === 'all'
    );
    const yearlyAll = yearlyDocs.find((d) => d.routeId === 'route-7' && d.checkpointId === 'all');

    expect(weeklyAll?.countSamples).toBeGreaterThan(0);
    expect(monthlyAll!.totalPassengers).toBeGreaterThan(weeklyAll!.totalPassengers);
    expect(sixMonthAll!.totalPassengers).toBeGreaterThan(monthlyAll!.totalPassengers);
    expect(yearlyAll!.countSamples).toBe(716);
    expect(sixMonthAll!.avgOccupancyPercent).toBeGreaterThan(50);
    expect(['08:00', '18:00']).toContain(sixMonthAll!.peakHour);
    expect(sixMonthAll!.anomalyCount).toBeGreaterThan(0);
    expect(sixMonthAll!.complaintCount).toBe(2); // C-1042 and C-1039 are on route-7

    const r7Complaints = complaintsByRoute.find((c) => c.routeId === 'route-7');
    expect(r7Complaints).toEqual({
      routeId: 'route-7',
      total: 2,
      open: 0,
      in_review: 1,
      resolved: 1,
    });
  });

  it('runs the Vercel Cron demandAggregate rollup idempotently without duplicate rows', async () => {
    await seedDatabaseData();

    const refDate = new Date();
    const firstRun = await runIdempotentDemandRollup(refDate);
    const countAfterFirst = await DemandAggregateModel.countDocuments({});

    const secondRun = await runIdempotentDemandRollup(refDate);
    const countAfterSecond = await DemandAggregateModel.countDocuments({});

    expect(countAfterFirst).toBeGreaterThan(0);
    expect(countAfterSecond).toBe(countAfterFirst);
    expect(secondRun).toEqual(firstRun);

    // Ensure raw seeded count matches expected query filter count (non-voided)
    const rawCount = await PassengerCountModel.countDocuments({ status: { $ne: 'voided' } });
    expect(rawCount).toBe(716);
  });
});
