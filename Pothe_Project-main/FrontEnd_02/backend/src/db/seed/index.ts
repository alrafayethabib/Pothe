import type { UserRole } from '../../config/constants';
import { getEnv } from '../../config/env';
import { getFirebaseAuth } from '../../config/firebase';
import { normalizeLoginIdentifier } from '../../lib/geo';
import { connectToDatabase, disconnectDatabase } from '../connect';
import { syncAllIndexesAndValidators } from '../indexes';
import { seedDatabaseData } from './seedData';
import { assertSafeToSeed } from './seedGuard';

async function ensureFirebaseAccount(params: {
  identifier: string;
  password: string;
  name: string;
  role: UserRole;
  company?: string;
}): Promise<string> {
  const fbAuth = getFirebaseAuth();
  const email = normalizeLoginIdentifier(params.identifier);

  let uid: string;
  try {
    const existing = await fbAuth.getUserByEmail(email);
    uid = existing.uid;
  } catch {
    const created = await fbAuth.createUser({
      email,
      password: params.password,
      displayName: params.name,
      emailVerified: true,
    });
    uid = created.uid;
  }

  await fbAuth.setCustomUserClaims(uid, {
    role: params.role,
    ...(params.company ? { company: params.company } : {}),
  });

  return uid;
}

async function runSeedCli() {
  assertSafeToSeed();
  const mongoOnly = process.argv.includes('--mongo-only');
  if (!mongoOnly) {
    getEnv();
  }
  await connectToDatabase();
  await syncAllIndexesAndValidators();

  if (mongoOnly) {
    const summary = await seedDatabaseData();
    console.log('Seed completed cleanly (--mongo-only):', summary);
    await disconnectDatabase();
    return;
  }

  const password = process.env.SEED_GOV_PASSWORD || 'PotheDemo#2026';
  const govEmail = process.env.SEED_GOV_EMAIL || 'planning@dtca.gov.bd';

  const [govUid, owner1Uid, owner2Uid, checkerUid, passengerUid] = await Promise.all([
    ensureFirebaseAccount({
      identifier: govEmail,
      password,
      name: 'Dr. Shahabuddin Ahmed',
      role: 'government',
    }),
    ensureFirebaseAccount({
      identifier: 'rafiqul@thikanabus.com',
      password,
      name: 'Al-Haj Rafiqul Islam',
      role: 'bus_owner',
      company: 'Thikana Paribahan',
    }),
    ensureFirebaseAccount({
      identifier: 'ops@bikolpobus.com',
      password,
      name: 'Kamrul Hasan',
      role: 'bus_owner',
      company: 'Bikolpo Paribahan',
    }),
    ensureFirebaseAccount({
      identifier: 'CHK-8801',
      password,
      name: 'Rahim Uddin',
      role: 'checker',
    }),
    ensureFirebaseAccount({
      identifier: 'ramim@example.com',
      password,
      name: 'Ramim Azad',
      role: 'passenger',
    }),
  ]);

  const summary = await seedDatabaseData({
    govUid,
    owner1Uid,
    owner2Uid,
    checkerUid,
    passengerUid,
  });

  console.log('Seed completed cleanly:', summary);
  await disconnectDatabase();
}

if (require.main === module) {
  runSeedCli().catch(async (err) => {
    console.error('Seed failed:', err);
    await disconnectDatabase();
    process.exit(1);
  });
}
