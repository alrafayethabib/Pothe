import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import {
  AuditLogModel,
  BusModel,
  CheckerAssignmentModel,
  CheckpointModel,
  PassengerCountModel,
  RouteModel,
  UserModel,
} from '../src/models';
import { mockFirebaseTokens } from './setup';

const app = createApp();

async function seedTransitFixtures() {
  mockFirebaseTokens.set('gov-tok', { uid: 'gov-1', role: 'government' });
  mockFirebaseTokens.set('chk-tok', { uid: 'chk-1', role: 'checker' });
  mockFirebaseTokens.set('chk2-tok', { uid: 'chk-2', role: 'checker' });
  mockFirebaseTokens.set('own1-tok', {
    uid: 'own-1',
    role: 'bus_owner',
    company: 'Thikana Paribahan',
  });
  mockFirebaseTokens.set('own2-tok', {
    uid: 'own-2',
    role: 'bus_owner',
    company: 'Bikolpo Paribahan',
  });

  await UserModel.insertMany([
    { firebaseUid: 'gov-1', name: 'Gov', role: 'government' },
    { firebaseUid: 'chk-1', name: 'Rahim', role: 'checker' },
    { firebaseUid: 'chk-2', name: 'Karim', role: 'checker' },
    { firebaseUid: 'own-1', name: 'Owner 1', role: 'bus_owner', company: 'Thikana Paribahan' },
    { firebaseUid: 'own-2', name: 'Owner 2', role: 'bus_owner', company: 'Bikolpo Paribahan' },
  ]);

  await RouteModel.create({
    code: 'route-7',
    name: 'Route 7: Mirpur 12 to Motijheel',
    nameBn: 'রুট ৭',
    origin: 'Mirpur 12',
    originBn: 'মিরপুর ১২',
    destination: 'Motijheel',
    destinationBn: 'মতিঝিল',
    via: 'Mirpur 10, Farmgate',
    viaBn: 'মিরপুর ১০, ফার্মগেট',
    distanceKm: 14.2,
    durationMin: 42,
    trafficLevel: 'light',
    isRecommended: true,
    checkpointIds: ['cp-mirpur-12', 'cp-mirpur-10', 'cp-farmgate'],
  });

  await CheckpointModel.insertMany([
    {
      checkpointId: 'cp-mirpur-12',
      routeId: 'route-7',
      name: 'Mirpur 12',
      nameBn: 'মিরপুর ১২',
      order: 1,
      location: { type: 'Point', coordinates: [90.3645, 23.8278] },
      radiusMeters: 100,
      avgTravelMinFromPrev: 6,
    },
    {
      checkpointId: 'cp-mirpur-10',
      routeId: 'route-7',
      name: 'Mirpur 10',
      nameBn: 'মিরপুর ১০',
      order: 2,
      location: { type: 'Point', coordinates: [90.3687, 23.8069] },
      radiusMeters: 120,
      avgTravelMinFromPrev: 8,
    },
    {
      checkpointId: 'cp-farmgate',
      routeId: 'route-7',
      name: 'Farmgate',
      nameBn: 'ফার্মগেট',
      order: 3,
      location: { type: 'Point', coordinates: [90.3872, 23.7561] },
      radiusMeters: 150,
      avgTravelMinFromPrev: 10,
    },
  ]);

  await BusModel.insertMany([
    {
      code: 'bus-thikana-1',
      plate: 'DM-11-2345',
      company: 'Thikana Paribahan',
      companyBn: 'ঠিকানা',
      ownerId: 'own-1',
      routeId: 'route-7',
      capacity: { sitting: 36, standing: 40, total: 76 },
      status: 'active',
    },
    {
      code: 'bus-bikolpo-1',
      plate: 'DM-14-5678',
      company: 'Bikolpo Paribahan',
      companyBn: 'বিকল্প',
      ownerId: 'own-2',
      routeId: 'route-bikolpo',
      capacity: { sitting: 36, standing: 35, total: 71 },
      status: 'active',
    },
  ]);

  await CheckerAssignmentModel.create({
    assignmentId: 'assign-1',
    checkerId: 'chk-1',
    checkerName: 'Rahim',
    routeId: 'route-7',
    checkpointId: 'cp-mirpur-10',
    checkpointName: 'Mirpur 10',
    checkpointNameBn: 'মিরপুর ১০',
    direction: 'both',
    shift: 'Morning',
    active: true,
    validFrom: new Date(),
  });
}

describe('Count Submission, Geofence, Anomaly, Grace Window, Idempotency & Discovery', () => {
  it('enforces geofence radius, checker route ownership, idempotency, anomaly flagging, and 300% cap', async () => {
    await seedTransitFixtures();

    const outsideRes = await request(app)
      .post('/api/v1/counts')
      .set('Authorization', 'Bearer chk-tok')
      .send({
        busId: 'bus-thikana-1',
        checkpointId: 'cp-mirpur-10',
        direction: 'up',
        sittingCount: 25,
        standingCount: 10,
        deviceLat: 23.733,
        deviceLng: 90.4172,
      });
    expect(outsideRes.status).toBe(403);
    expect(outsideRes.body.error.code).toBe('GEOFENCE_VIOLATION');

    const wrongRouteBus = await request(app)
      .post('/api/v1/counts')
      .set('Authorization', 'Bearer chk-tok')
      .send({
        busId: 'bus-bikolpo-1',
        checkpointId: 'cp-mirpur-10',
        direction: 'up',
        sittingCount: 20,
        standingCount: 5,
        deviceLat: 23.8069,
        deviceLng: 90.3687,
      });
    expect(wrongRouteBus.status).toBe(403);

    const capExceeded = await request(app)
      .post('/api/v1/counts')
      .set('Authorization', 'Bearer chk-tok')
      .send({
        busId: 'bus-thikana-1',
        checkpointId: 'cp-mirpur-10',
        direction: 'up',
        sittingCount: 100,
        standingCount: 135,
        deviceLat: 23.8069,
        deviceLng: 90.3687,
      });
    expect(capExceeded.status).toBe(400);
    expect(capExceeded.body.error.code).toBe('CAPACITY_EXCEEDED');

    const payload = {
      busId: 'bus-thikana-1',
      checkpointId: 'cp-mirpur-10',
      direction: 'up',
      sittingCount: 36,
      standingCount: 64,
      deviceLat: 23.8069,
      deviceLng: 90.3687,
    };

    const first = await request(app)
      .post('/api/v1/counts')
      .set('Authorization', 'Bearer chk-tok')
      .set('Idempotency-Key', 'idem-req-001')
      .send(payload);

    expect(first.status).toBe(201);
    expect(first.body.data.anomaly).toBe(true);
    expect(first.body.meta.idempotentReplay).toBe(false);

    const replay = await request(app)
      .post('/api/v1/counts')
      .set('Authorization', 'Bearer chk-tok')
      .set('Idempotency-Key', 'idem-req-001')
      .send(payload);

    expect(replay.status).toBe(200);
    expect(replay.body.meta.idempotentReplay).toBe(true);
    expect(replay.body.data.id).toBe(first.body.data.id);

    const totalSaved = await PassengerCountModel.countDocuments({});
    expect(totalSaved).toBe(1);
  });

  it('enforces grace window ownership (submitting checker inside, only government after) & writes auditLogs', async () => {
    await seedTransitFixtures();

    const submit = await request(app)
      .post('/api/v1/counts')
      .set('Authorization', 'Bearer chk-tok')
      .send({
        busId: 'bus-thikana-1',
        checkpointId: 'cp-mirpur-10',
        direction: 'up',
        sittingCount: 28,
        standingCount: 12,
        deviceLat: 23.8069,
        deviceLng: 90.3687,
      });

    const entryId = submit.body.data.id;

    const otherChk = await request(app)
      .patch(`/api/v1/counts/${entryId}`)
      .set('Authorization', 'Bearer chk2-tok')
      .send({ sittingCount: 20, standingCount: 5, correctionReason: 'Wrong checker' });
    expect(otherChk.status).toBe(403);

    const govInside = await request(app)
      .patch(`/api/v1/counts/${entryId}`)
      .set('Authorization', 'Bearer gov-tok')
      .send({ sittingCount: 20, standingCount: 5, correctionReason: 'Too early' });
    expect(govInside.status).toBe(403);

    const chkCorrect = await request(app)
      .patch(`/api/v1/counts/${entryId}`)
      .set('Authorization', 'Bearer chk-tok')
      .send({ sittingCount: 30, standingCount: 10, correctionReason: 'Typing mistake' });
    expect(chkCorrect.status).toBe(200);
    expect(chkCorrect.body.data.status).toBe('corrected');
    expect(chkCorrect.body.data.originalSitting).toBe(28);

    await PassengerCountModel.updateOne(
      { entryId },
      { $set: { graceExpiresAt: new Date(Date.now() - 60000) } }
    );

    const chkExpired = await request(app)
      .post(`/api/v1/counts/${entryId}/void`)
      .set('Authorization', 'Bearer chk-tok')
      .send({ reason: 'Late void attempt' });
    expect(chkExpired.status).toBe(403);
    expect(chkExpired.body.error.code).toBe('GRACE_WINDOW_EXPIRED');

    const govVoid = await request(app)
      .post(`/api/v1/counts/${entryId}/void`)
      .set('Authorization', 'Bearer gov-tok')
      .send({ reason: 'Post-audit void' });
    expect(govVoid.status).toBe(200);
    expect(govVoid.body.data.status).toBe('voided');

    const logs = await AuditLogModel.find({ entityId: entryId }).lean();
    expect(logs.map((l) => l.action)).toEqual(
      expect.arrayContaining(['count_created', 'count_corrected', 'count_voided'])
    );
  });

  it('discovers buses behind passenger via BusLatestStatus & 2dsphere checkpoint lookup, and scopes owner buses', async () => {
    await seedTransitFixtures();

    await request(app).post('/api/v1/counts').set('Authorization', 'Bearer chk-tok').send({
      busId: 'bus-thikana-1',
      checkpointId: 'cp-mirpur-10',
      direction: 'up',
      sittingCount: 24,
      standingCount: 6,
      deviceLat: 23.8069,
      deviceLng: 90.3687,
    });

    // Discover using lat/lng snapped via 2dsphere near Farmgate
    const disc = await request(app).get(
      '/api/v1/discovery/buses-behind?routeId=route-7&lat=23.7565&lng=90.3870&direction=up'
    );
    expect(disc.status).toBe(200);
    expect(disc.body.data.mostLikely).toHaveLength(1);
    expect(disc.body.data.mostLikely[0].licensePlate).toBe('DM-11-2345');
    expect(disc.body.meta.passengerCheckpointId).toBe('cp-farmgate');

    const own1Fleet = await request(app)
      .get('/api/v1/buses')
      .set('Authorization', 'Bearer own1-tok');
    expect(own1Fleet.status).toBe(200);
    expect(own1Fleet.body.data).toHaveLength(1);
    expect(own1Fleet.body.data[0].id).toBe('bus-thikana-1');

    const own2Forbidden = await request(app)
      .get('/api/v1/buses/bus-thikana-1')
      .set('Authorization', 'Bearer own2-tok');
    expect(own2Forbidden.status).toBe(403);
  });
});
