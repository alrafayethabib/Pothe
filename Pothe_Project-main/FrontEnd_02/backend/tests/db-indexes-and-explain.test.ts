import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { syncAllIndexesAndValidators, verifyKeyQueryExplainPlans } from '../src/db/indexes';
import { seedDatabaseData } from '../src/db/seed/seedData';
import { assertSafeToSeed } from '../src/db/seed/seedGuard';

describe('Database Indexes, explain() Plans, $jsonSchema Validators & Seed Guard', () => {
  it('creates all indexes and verifies IXSCAN / 2dsphere index plans on key queries', async () => {
    const syncRes = await syncAllIndexesAndValidators();
    expect(syncRes.modelsSynced).toBeGreaterThanOrEqual(11);
    expect(syncRes.validatorsApplied).toEqual(
      expect.arrayContaining([
        'users',
        'routes',
        'checkpoints',
        'buses',
        'checkerAssignments',
        'passengerCounts',
        'busLatestStatus',
        'demandAggregates',
        'complaints',
        'deviceTokens',
        'auditLogs',
      ])
    );

    await seedDatabaseData();

    const explainPlans = await verifyKeyQueryExplainPlans();
    expect(explainPlans).toHaveLength(5);
    for (const check of explainPlans) {
      expect(
        check.usesIndex,
        `Expected ${check.name} to use index, got ${check.stages.join(' -> ')}`
      ).toBe(true);
    }
  });

  it('enforces Atlas $jsonSchema validators on raw MongoDB writes bypassing Mongoose', async () => {
    await syncAllIndexesAndValidators();
    const db = mongoose.connection.db!;

    // Raw write missing required negative/enum constraints must fail with MongoServerError code 121
    await expect(
      db.collection('passengerCounts').insertOne({
        entryId: 'bad-raw-doc',
        sitting: -5,
      })
    ).rejects.toThrow();

    await expect(
      db.collection('users').insertOne({
        firebaseUid: 'bad-role-user',
        role: 'owner', // legacy alias prohibited at Atlas validator level too
        name: 'Bad Role',
        status: 'active',
      })
    ).rejects.toThrow();
  });

  it('refuses to run seed script against production DB unless explicit flags are set', () => {
    expect(() =>
      assertSafeToSeed({
        nodeEnv: 'production',
        mongoUri: 'mongodb+srv://cluster0.mongodb.net/pothe',
      })
    ).toThrow(/Refusing to run seed/);

    expect(() =>
      assertSafeToSeed({
        nodeEnv: 'development',
        mongoUri: 'mongodb+srv://pothe-prod.mongodb.net/pothe',
      })
    ).toThrow(/Refusing to run seed/);

    expect(() =>
      assertSafeToSeed({
        nodeEnv: 'production',
        mongoUri: 'mongodb+srv://pothe-prod.mongodb.net/pothe',
        forceFlag: true,
        allowProdEnv: 'true',
      })
    ).not.toThrow();
  });
});
