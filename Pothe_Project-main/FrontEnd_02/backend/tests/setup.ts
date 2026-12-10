import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, vi } from 'vitest';
import { connectToDatabase, disconnectDatabase } from '../src/config/db';
import { resetEnvCache } from '../src/config/env';

// Ensure safe test env defaults before anything reads getEnv()
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/pothe-test';
process.env.FIREBASE_PROJECT_ID = 'pothe-test-project';
process.env.FIREBASE_CLIENT_EMAIL = 'test-admin@pothe-test-project.iam.gserviceaccount.com';
process.env.FIREBASE_PRIVATE_KEY =
  '-----BEGIN PRIVATE KEY-----\\nTEST_KEY\\n-----END PRIVATE KEY-----\\n';
process.env.CORS_ORIGINS = 'http://localhost:5173,http://localhost';
process.env.CRON_SECRET = 'test-cron-secret-123456';
process.env.COUNT_GRACE_WINDOW_SECONDS = '300';
process.env.ANOMALY_CAPACITY_PERCENT = '120';
process.env.MAX_CAPACITY_PERCENT = '300';

export interface MockFirebaseTokenPayload {
  uid: string;
  email?: string;
  role?: string;
  company?: string;
  name?: string;
}

export const mockFirebaseTokens = new Map<string, MockFirebaseTokenPayload>();
export const mockCreatedFirebaseUsers = new Map<
  string,
  { uid: string; email: string; claims: Record<string, unknown>; disabled: boolean }
>();

vi.mock('../src/config/firebase', () => {
  return {
    getFirebaseAuth: () => ({
      verifyIdToken: async (token: string) => {
        const payload = mockFirebaseTokens.get(token);
        if (!payload) {
          throw new Error('Invalid mock token');
        }
        return payload;
      },
      setCustomUserClaims: async (uid: string, claims: Record<string, unknown>) => {
        for (const [, p] of mockFirebaseTokens) {
          if (p.uid === uid && typeof claims.role === 'string') {
            p.role = claims.role;
          }
        }
        const existing = mockCreatedFirebaseUsers.get(uid);
        if (existing) {
          existing.claims = claims;
        }
      },
      createUser: async (props: { email: string; displayName?: string }) => {
        const uid = `fb-uid-${mockCreatedFirebaseUsers.size + 100}`;
        mockCreatedFirebaseUsers.set(uid, {
          uid,
          email: props.email,
          claims: {},
          disabled: false,
        });
        return { uid, email: props.email, displayName: props.displayName };
      },
      updateUser: async (uid: string, props: { disabled?: boolean }) => {
        const existing = mockCreatedFirebaseUsers.get(uid);
        if (existing && props.disabled !== undefined) {
          existing.disabled = props.disabled;
        }
        return existing ?? { uid };
      },
    }),
  };
});

let mongoServer: MongoMemoryServer | null = null;

beforeAll(async () => {
  resetEnvCache();
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  process.env.MONGODB_URI = uri;
  resetEnvCache();
  await connectToDatabase(uri);
});

beforeEach(async () => {
  mockFirebaseTokens.clear();
  mockCreatedFirebaseUsers.clear();
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongoServer) {
    await mongoServer.stop();
  }
});
