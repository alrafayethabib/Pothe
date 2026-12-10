import { connectToDatabase } from './config/db';
import { getEnv } from './config/env';
import { logger } from './lib/logger';
import { createApp } from './app';

async function startLocalServer() {
  const env = getEnv();
  await connectToDatabase();
  const app = createApp();

  app.listen(env.PORT, '0.0.0.0', () => {
    logger.info({ port: env.PORT }, 'Pothe API local dev server listening');
  });
}

startLocalServer().catch((err) => {
  logger.error({ err }, 'Failed to start Pothe API server');
  process.exit(1);
});
