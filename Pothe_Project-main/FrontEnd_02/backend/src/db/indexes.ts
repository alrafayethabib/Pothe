import mongoose from 'mongoose';
import {
  AuditLogModel,
  BusLatestStatusModel,
  BusModel,
  CheckerAssignmentModel,
  CheckpointModel,
  ComplaintModel,
  DemandAggregateModel,
  DeviceTokenModel,
  EtaCacheModel,
  IdempotencyModel,
  NotificationModel,
  PassengerCountModel,
  RouteModel,
  RouteSubscriptionModel,
  UserModel,
} from '../models';
import { connectToDatabase, disconnectDatabase } from './connect';
import { applyCollectionValidators } from './validators';

const ALL_MODELS = [
  UserModel,
  RouteModel,
  CheckpointModel,
  BusModel,
  CheckerAssignmentModel,
  PassengerCountModel,
  BusLatestStatusModel,
  DemandAggregateModel,
  ComplaintModel,
  DeviceTokenModel,
  AuditLogModel,
  NotificationModel,
  RouteSubscriptionModel,
  IdempotencyModel,
  EtaCacheModel,
] as const;

export async function syncAllIndexesAndValidators(): Promise<{
  modelsSynced: number;
  validatorsApplied: string[];
}> {
  for (const model of ALL_MODELS) {
    await model.createCollection().catch(() => undefined);
    await model.syncIndexes();
  }

  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Database connection unavailable when applying validators');
  }
  const validatorsApplied = await applyCollectionValidators(db);

  return {
    modelsSynced: ALL_MODELS.length,
    validatorsApplied,
  };
}

export function extractStageNames(planNode: unknown): string[] {
  if (!planNode || typeof planNode !== 'object') return [];
  const node = planNode as Record<string, unknown>;
  const stages: string[] = [];

  if (typeof node.stage === 'string') {
    stages.push(node.stage);
  }
  if (node.inputStage) {
    stages.push(...extractStageNames(node.inputStage));
  }
  if (Array.isArray(node.inputStages)) {
    for (const child of node.inputStages) {
      stages.push(...extractStageNames(child));
    }
  }
  if (Array.isArray(node.shards)) {
    for (const shard of node.shards) {
      if (shard && typeof shard === 'object' && 'winningPlan' in shard) {
        stages.push(...extractStageNames((shard as { winningPlan: unknown }).winningPlan));
      }
    }
  }
  return stages;
}

export interface ExplainCheckResult {
  name: string;
  stages: string[];
  usesIndex: boolean;
}

export async function verifyKeyQueryExplainPlans(): Promise<ExplainCheckResult[]> {
  const results: ExplainCheckResult[] = [];

  const checkExplain = async (name: string, explainPromise: Promise<unknown>) => {
    const raw = (await explainPromise) as {
      queryPlanner?: { winningPlan?: unknown };
    };
    const stages = extractStageNames(raw?.queryPlanner?.winningPlan);
    const hasIndex =
      stages.includes('IXSCAN') ||
      stages.includes('GEO_NEAR_2DSPHERE') ||
      stages.includes('COUNT_SCAN');
    const hasCollScan = stages.includes('COLLSCAN');
    results.push({
      name,
      stages,
      usesIndex: hasIndex && !hasCollScan,
    });
  };

  await checkExplain(
    'busLatestStatus.discoveryByRouteDirection',
    BusLatestStatusModel.find({
      routeId: 'route-7',
      direction: 'up',
      lastCheckpointOrder: { $lte: 5 },
    })
      .sort({ recordedAt: -1 })
      .explain('executionStats')
  );

  await checkExplain(
    'checkpoints.geoNear2dsphere',
    CheckpointModel.find({
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [90.3687, 23.8069] },
          $maxDistance: 2000,
        },
      },
    }).explain('executionStats')
  );

  await checkExplain(
    'passengerCounts.byCheckpointTimeRange',
    PassengerCountModel.find({
      checkpointId: 'cp-mirpur-10',
      recordedAt: { $gte: new Date(Date.now() - 86400000) },
    })
      .sort({ recordedAt: -1 })
      .explain('executionStats')
  );

  await checkExplain(
    'buses.ownerFleetLookup',
    BusModel.find({ ownerId: 'owner-1', status: 'active' }).explain('executionStats')
  );

  await checkExplain(
    'complaints.byStatusRecency',
    ComplaintModel.find({ status: 'open' }).sort({ createdAt: -1 }).explain('executionStats')
  );

  return results;
}

if (require.main === module) {
  (async () => {
    await connectToDatabase();
    const syncRes = await syncAllIndexesAndValidators();
    const explainResults = await verifyKeyQueryExplainPlans();
    console.log('Indexes & validators synced:', syncRes);
    console.table(explainResults);
    const anyFailed = explainResults.some((r) => !r.usesIndex);
    await disconnectDatabase();
    if (anyFailed) {
      console.error('One or more key queries fell back to COLLSCAN');
      process.exit(1);
    }
  })().catch(async (err) => {
    console.error('Failed to sync indexes:', err);
    await disconnectDatabase();
    process.exit(1);
  });
}
