import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { getEnv, resetEnvCache } from '../src/config/env';
import { normalizeLoginIdentifier } from '../src/lib/geo';
import { UserModel } from '../src/models';
import { mockCreatedFirebaseUsers, mockFirebaseTokens } from './setup';

const app = createApp();

describe('Environment fail-fast, Health, Auth & Role Guards', () => {
  it('fails fast naming only missing env variable when a required var is absent', () => {
    const prevUri = process.env.MONGODB_URI;
    delete process.env.MONGODB_URI;
    resetEnvCache();
    expect(() => getEnv()).toThrow(/MONGODB_URI/);
    process.env.MONGODB_URI = prevUri;
    resetEnvCache();
  });

  it('normalizes bare IDs to <id>@pothe.local and lowercases full emails', () => {
    expect(normalizeLoginIdentifier('CHK-8801')).toBe('chk-8801@pothe.local');
    expect(normalizeLoginIdentifier('Planning@DTCA.GOV.BD')).toBe('planning@dtca.gov.bd');
    expect(() => normalizeLoginIdentifier('bad id with spaces!')).toThrow();
  });

  it('GET /api/health returns ok with connected database', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database).toBe('connected');
  });

  it('auto-provisions passenger profile on first POST /api/v1/auth/session', async () => {
    mockFirebaseTokens.set('pax-token', {
      uid: 'pax-uid-1',
      email: 'ramim@example.com',
      name: 'Ramim Azad',
    });

    const res = await request(app)
      .post('/api/v1/auth/session')
      .set('Authorization', 'Bearer pax-token');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('passenger');
    expect(mockFirebaseTokens.get('pax-token')?.role).toBe('passenger');
  });

  it('rejects unauthenticated requests and legacy role aliases', async () => {
    const unauth = await request(app).get('/api/v1/users/me');
    expect(unauth.status).toBe(401);
    expect(unauth.body.error.code).toBe('UNAUTHORIZED');

    mockFirebaseTokens.set('legacy-alias-token', {
      uid: 'legacy-1',
      role: 'owner',
    });
    const aliasRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', 'Bearer legacy-alias-token');
    expect(aliasRes.status).toBe(403);
  });

  it('allows only government to create privileged accounts and enforces role guards', async () => {
    mockFirebaseTokens.set('pax-token', {
      uid: 'pax-uid-1',
      role: 'passenger',
      email: 'pax@example.com',
    });
    mockFirebaseTokens.set('gov-token', {
      uid: 'gov-uid-1',
      role: 'government',
      email: 'planning@dtca.gov.bd',
    });
    await UserModel.create({
      firebaseUid: 'gov-uid-1',
      email: 'planning@dtca.gov.bd',
      name: 'DTCA Officer',
      role: 'government',
    });

    const forbidden = await request(app)
      .post('/api/v1/users')
      .set('Authorization', 'Bearer pax-token')
      .send({
        loginId: 'CHK-9001',
        password: 'StrongPassword123',
        name: 'Checker Two',
        role: 'checker',
      });
    expect(forbidden.status).toBe(403);

    const created = await request(app)
      .post('/api/v1/users')
      .set('Authorization', 'Bearer gov-token')
      .send({
        loginId: 'CHK-9001',
        password: 'StrongPassword123',
        name: 'Checker Two',
        role: 'checker',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.email).toBe('chk-9001@pothe.local');
    expect(created.body.data.role).toBe('checker');

    const fbEntry = Array.from(mockCreatedFirebaseUsers.values())[0];
    expect(fbEntry.claims.role).toBe('checker');
  });
});
