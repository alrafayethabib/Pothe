import pino from 'pino';

const defaultLevel = process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'test' ? 'silent' : 'info');

export const logger = pino({
  level: defaultLevel,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.token',
      '*.idToken',
      '*.privateKey',
      '*.FIREBASE_PRIVATE_KEY',
      '*.phone',
      '*.email',
      'headers.authorization',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'pothe-api',
    env: process.env.NODE_ENV ?? 'development',
  },
});
