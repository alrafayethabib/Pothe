import type { IncomingMessage, ServerResponse } from 'http';
import type { Express } from 'express';
import { connectToDatabase } from '../src/config/db';
import { getEnv } from '../src/config/env';

let cachedApp: Express | null = null;

function getExpressApp(): Express {
  if (!cachedApp) {
    // Validate env eagerly on first invocation
    getEnv();
    // Lazy-require app to keep initial module evaluation small
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createApp } = require('../src/app') as { createApp: () => Express };
    cachedApp = createApp();
  }
  return cachedApp;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await connectToDatabase();
  const app = getExpressApp();
  app(req, res);
}
