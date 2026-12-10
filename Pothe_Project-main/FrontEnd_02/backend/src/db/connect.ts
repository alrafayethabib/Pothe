import mongoose from 'mongoose';
import { getMongoUri } from '../config/env';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __potheMongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.__potheMongooseCache ?? {
  conn: null,
  promise: null,
};

globalThis.__potheMongooseCache = cached;

mongoose.set('strictQuery', true);

/**
 * Serverless-safe Mongoose connection pool tuned for MongoDB Atlas M0 Free Tier
 * (500 total connection limit shared across serverless containers).
 */
export async function connectToDatabase(uriOverride?: string): Promise<typeof mongoose> {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    const uri = uriOverride ?? getMongoUri();
    const isProd = (process.env.NODE_ENV ?? 'development') === 'production';

    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        maxPoolSize: 5,
        minPoolSize: 0,
        maxIdleTimeMS: 10000,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 20000,
        autoIndex: !isProd,
      })
      .then((m) => {
        cached.conn = m;
        return m;
      })
      .catch((err) => {
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

export async function disconnectDatabase(): Promise<void> {
  cached.conn = null;
  cached.promise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
