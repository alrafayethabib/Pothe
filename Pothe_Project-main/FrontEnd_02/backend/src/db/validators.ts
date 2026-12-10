import type mongoose from 'mongoose';

type MongoDb = NonNullable<typeof mongoose.connection.db>;
import {
  BUS_STATUSES,
  COMPLAINT_AGAINST,
  COMPLAINT_STATUSES,
  COUNT_STATUSES,
  CROWD_STATUSES,
  DEVICE_APPS,
  DEVICE_PLATFORMS,
  DIRECTIONS,
  USER_ROLES,
} from '../config/constants';
import { AGGREGATE_GRANULARITIES } from '../models/DemandAggregate';

export const COLLECTION_JSON_SCHEMAS: Record<string, Record<string, unknown>> = {
  users: {
    bsonType: 'object',
    required: ['firebaseUid', 'role', 'name', 'status'],
    properties: {
      firebaseUid: { bsonType: 'string', minLength: 1 },
      role: { enum: [...USER_ROLES] },
      name: { bsonType: 'string', minLength: 1 },
      status: { enum: ['active', 'warned', 'suspended'] },
      warningCount: { bsonType: ['int', 'double', 'long'], minimum: 0 },
    },
  },
  routes: {
    bsonType: 'object',
    required: ['code', 'name', 'origin', 'destination', 'distanceKm', 'durationMin'],
    properties: {
      code: { bsonType: 'string', minLength: 1 },
      name: { bsonType: 'string', minLength: 1 },
      distanceKm: { bsonType: ['int', 'double'], minimum: 0 },
      durationMin: { bsonType: ['int', 'double'], minimum: 1 },
      isActive: { bsonType: 'bool' },
    },
  },
  checkpoints: {
    bsonType: 'object',
    required: ['checkpointId', 'routeId', 'name', 'order', 'location', 'radiusMeters'],
    properties: {
      checkpointId: { bsonType: 'string', minLength: 1 },
      routeId: { bsonType: 'string', minLength: 1 },
      order: { bsonType: ['int', 'double', 'long'], minimum: 1 },
      radiusMeters: { bsonType: ['int', 'double'], minimum: 10 },
      location: {
        bsonType: 'object',
        required: ['type', 'coordinates'],
        properties: {
          type: { enum: ['Point'] },
          coordinates: {
            bsonType: 'array',
            minItems: 2,
            maxItems: 2,
            items: { bsonType: ['double', 'int'] },
          },
        },
      },
    },
  },
  buses: {
    bsonType: 'object',
    required: ['code', 'plate', 'routeId', 'ownerId', 'capacity', 'status'],
    properties: {
      code: { bsonType: 'string', minLength: 1 },
      plate: { bsonType: 'string', minLength: 1 },
      routeId: { bsonType: 'string', minLength: 1 },
      ownerId: { bsonType: 'string', minLength: 1 },
      status: { enum: [...BUS_STATUSES] },
      capacity: {
        bsonType: 'object',
        required: ['sitting', 'standing', 'total'],
        properties: {
          sitting: { bsonType: ['int', 'double', 'long'], minimum: 1 },
          standing: { bsonType: ['int', 'double', 'long'], minimum: 0 },
          total: { bsonType: ['int', 'double', 'long'], minimum: 1 },
        },
      },
    },
  },
  checkerAssignments: {
    bsonType: 'object',
    required: ['assignmentId', 'checkerId', 'routeId', 'checkpointId', 'active', 'validFrom'],
    properties: {
      assignmentId: { bsonType: 'string', minLength: 1 },
      checkerId: { bsonType: 'string', minLength: 1 },
      routeId: { bsonType: 'string', minLength: 1 },
      checkpointId: { bsonType: 'string', minLength: 1 },
      active: { bsonType: 'bool' },
    },
  },
  passengerCounts: {
    bsonType: 'object',
    required: [
      'entryId',
      'busId',
      'routeId',
      'checkpointId',
      'checkerId',
      'sitting',
      'standing',
      'total',
      'recordedAt',
      'location',
      'status',
    ],
    properties: {
      entryId: { bsonType: 'string', minLength: 1 },
      busId: { bsonType: 'string', minLength: 1 },
      routeId: { bsonType: 'string', minLength: 1 },
      checkpointId: { bsonType: 'string', minLength: 1 },
      checkerId: { bsonType: 'string', minLength: 1 },
      direction: { enum: [...DIRECTIONS] },
      sitting: { bsonType: ['int', 'double', 'long'], minimum: 0 },
      standing: { bsonType: ['int', 'double', 'long'], minimum: 0 },
      total: { bsonType: ['int', 'double', 'long'], minimum: 0 },
      anomaly: { bsonType: 'bool' },
      status: { enum: [...COUNT_STATUSES] },
      recordedAt: { bsonType: 'date' },
      location: {
        bsonType: 'object',
        required: ['type', 'coordinates'],
        properties: {
          type: { enum: ['Point'] },
          coordinates: { bsonType: 'array', minItems: 2, maxItems: 2 },
        },
      },
    },
  },
  busLatestStatus: {
    bsonType: 'object',
    required: [
      'busId',
      'routeId',
      'direction',
      'lastCheckpointId',
      'lastCheckpointOrder',
      'recordedAt',
      'sitting',
      'standing',
      'total',
      'crowdLevel',
    ],
    properties: {
      busId: { bsonType: 'string', minLength: 1 },
      routeId: { bsonType: 'string', minLength: 1 },
      direction: { enum: [...DIRECTIONS] },
      sitting: { bsonType: ['int', 'double', 'long'], minimum: 0 },
      standing: { bsonType: ['int', 'double', 'long'], minimum: 0 },
      total: { bsonType: ['int', 'double', 'long'], minimum: 0 },
      crowdLevel: { enum: [...CROWD_STATUSES] },
    },
  },
  demandAggregates: {
    bsonType: 'object',
    required: [
      'granularity',
      'periodKey',
      'routeId',
      'checkpointId',
      'totalPassengers',
      'countSamples',
    ],
    properties: {
      granularity: { enum: [...AGGREGATE_GRANULARITIES] },
      periodKey: { bsonType: 'string', minLength: 1 },
      routeId: { bsonType: 'string', minLength: 1 },
      checkpointId: { bsonType: 'string', minLength: 1 },
      totalPassengers: { bsonType: ['int', 'double', 'long'], minimum: 0 },
      countSamples: { bsonType: ['int', 'double', 'long'], minimum: 0 },
    },
  },
  complaints: {
    bsonType: 'object',
    required: ['complaintId', 'reporterId', 'targetType', 'category', 'message', 'status'],
    properties: {
      complaintId: { bsonType: 'string', minLength: 1 },
      reporterId: { bsonType: 'string', minLength: 1 },
      targetType: { enum: [...COMPLAINT_AGAINST] },
      category: { bsonType: 'string', minLength: 1 },
      message: { bsonType: 'string', minLength: 1 },
      status: { enum: [...COMPLAINT_STATUSES] },
    },
  },
  deviceTokens: {
    bsonType: 'object',
    required: ['userId', 'token', 'platform', 'deviceId', 'app'],
    properties: {
      userId: { bsonType: 'string', minLength: 1 },
      token: { bsonType: 'string', minLength: 1 },
      platform: { enum: [...DEVICE_PLATFORMS] },
      app: { enum: [...DEVICE_APPS] },
    },
  },
  auditLogs: {
    bsonType: 'object',
    required: ['action', 'actorUid', 'actorRole', 'entityType', 'entityId'],
    properties: {
      actorUid: { bsonType: 'string', minLength: 1 },
      actorRole: { enum: [...USER_ROLES] },
      entityType: { enum: ['count', 'complaint', 'user'] },
      entityId: { bsonType: 'string', minLength: 1 },
    },
  },
};

export async function applyCollectionValidators(db: MongoDb): Promise<string[]> {
  const existing = new Set(
    (await db.listCollections().toArray()).map((c: { name: string }) => c.name)
  );
  const applied: string[] = [];

  for (const [collectionName, schema] of Object.entries(COLLECTION_JSON_SCHEMAS)) {
    const validator = { $jsonSchema: schema };
    if (!existing.has(collectionName)) {
      await db.createCollection(collectionName, {
        validator,
        validationLevel: 'strict',
        validationAction: 'error',
      });
    } else {
      await db.command({
        collMod: collectionName,
        validator,
        validationLevel: 'strict',
        validationAction: 'error',
      });
    }
    applied.push(collectionName);
  }

  return applied;
}
