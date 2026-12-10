export function assertSafeToSeed(options?: {
  nodeEnv?: string;
  mongoUri?: string;
  forceFlag?: boolean;
  allowProdEnv?: string;
}): void {
  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const mongoUri = (options?.mongoUri ?? process.env.MONGODB_URI ?? '').toLowerCase();
  const forceFlag = options?.forceFlag ?? process.argv.includes('--force-prod-seed');
  const allowProdEnv = (options?.allowProdEnv ?? process.env.ALLOW_PROD_SEED ?? '') === 'true';

  const looksLikeProdUri =
    mongoUri.includes('prod') && !mongoUri.includes('nonprod') && !mongoUri.includes('staging');

  if ((nodeEnv === 'production' || looksLikeProdUri) && !(forceFlag && allowProdEnv)) {
    throw new Error(
      'Refusing to run seed against production database. Pass both ALLOW_PROD_SEED=true and --force-prod-seed to override intentionally.'
    );
  }
}
