import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import {
  BusModel,
  CheckerAssignmentModel,
  CheckpointModel,
  RouteModel,
  UserModel,
} from '../src/models';
import { mockFirebaseTokens } from './setup';

const app = createApp();

async function seedPortalFixtures() {
  mockFirebaseTokens.set('pax-tok', { uid: 'pax-1', role: 'passenger', name: 'Ramim' });
  mockFirebaseTokens.set('chk-tok', { uid: 'chk-1', role: 'checker', name: 'Rahim' });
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
  mockFirebaseTokens.set('gov-tok', { uid: 'gov-1', role: 'government' });

  await UserModel.insertMany([
    { firebaseUid: 'pax-1', name: 'Ramim', role: 'passenger' },
    { firebaseUid: 'chk-1', name: 'Rahim', role: 'checker' },
    { firebaseUid: 'own-1', name: 'Owner 1', role: 'bus_owner', company: 'Thikana Paribahan' },
    { firebaseUid: 'own-2', name: 'Owner 2', role: 'bus_owner', company: 'Bikolpo Paribahan' },
    { firebaseUid: 'gov-1', name: 'Gov Officer', role: 'government' },
  ]);

  await RouteModel.create({
    code: 'route-7',
    name: 'Route 7: Mirpur 12 to Motijheel',
    nameBn: 'রুট ৭',
    origin: 'Mirpur 12',
    originBn: 'মিরপুর ১২',
    destination: 'Motijheel',
    destinationBn: 'মতিঝিল',
    via: 'Farmgate',
    viaBn: 'ফার্মগেট',
    distanceKm: 14.2,
    durationMin: 42,
    trafficLevel: 'moderate',
    isRecommended: true,
    checkpointIds: ['cp-mirpur-10'],
  });

  await CheckpointModel.create({
    checkpointId: 'cp-mirpur-10',
    routeId: 'route-7',
    name: 'Mirpur 10',
    nameBn: 'মিরপুর ১০',
    order: 1,
    location: { type: 'Point', coordinates: [90.3687, 23.8069] },
    radiusMeters: 120,
    avgTravelMinFromPrev: 6,
  });

  await BusModel.create({
    code: 'bus-thikana-2345',
    plate: 'DM-11-2345',
    company: 'Thikana Paribahan',
    companyBn: 'ঠিকানা',
    ownerId: 'own-1',
    routeId: 'route-7',
    capacity: { sitting: 36, standing: 40, total: 76 },
    status: 'active',
  });

  await CheckerAssignmentModel.create({
    assignmentId: 'assign-1',
    checkerId: 'chk-1',
    checkerName: 'Rahim',
    routeId: 'route-7',
    checkpointId: 'cp-mirpur-10',
    checkpointName: 'Mirpur 10',
    checkpointNameBn: 'মিরপুর ১০',
    direction: 'up',
    shift: 'Morning',
    active: true,
    validFrom: new Date(),
  });
}

describe('Complaints, Owner Scope, Government Reports, Cron, Devices & Notifications', () => {
  it('validates complaint photoUrl strict HTTPS allowlist, redacts reporter from owners, and triggers resolution notification', async () => {
    await seedPortalFixtures();

    const badPhoto = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', 'Bearer pax-tok')
      .send({
        complaintAgainst: 'bus_staff',
        targetName: 'Thikana Conductor',
        busLicensePlate: 'DM-11-2345',
        category: 'Overcharging',
        description: 'Charged extra fare at Farmgate stop',
        photoUrl: 'data:image/png;base64,iVBORw0KGgo=',
      });
    expect(badPhoto.status).toBe(400);

    const created = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', 'Bearer pax-tok')
      .send({
        complaintAgainst: 'bus_staff',
        targetName: 'Thikana Conductor',
        busLicensePlate: 'DM-11-2345',
        category: 'Overcharging',
        description: 'Charged extra fare at Farmgate stop',
        photoUrl: 'https://firebasestorage.googleapis.com/v0/b/pothe/o/evidence.jpg',
      });
    expect(created.status).toBe(201);
    const complaintId = created.body.data.id;

    const own1List = await request(app)
      .get('/api/v1/owner/complaints')
      .set('Authorization', 'Bearer own1-tok');
    expect(own1List.status).toBe(200);
    expect(own1List.body.data).toHaveLength(1);
    expect(own1List.body.data[0].reporterId).toBeUndefined();

    const own2List = await request(app)
      .get('/api/v1/owner/complaints')
      .set('Authorization', 'Bearer own2-tok');
    expect(own2List.body.data).toHaveLength(0);

    const resolved = await request(app)
      .patch(`/api/v1/complaints/${complaintId}/status`)
      .set('Authorization', 'Bearer own1-tok')
      .send({ status: 'resolved', resolutionNote: 'Conductor reprimanded and fare refunded.' });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.status).toBe('resolved');

    const paxNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', 'Bearer pax-tok');
    expect(paxNotifs.status).toBe(200);
    expect(paxNotifs.body.data.length).toBeGreaterThanOrEqual(1);
    expect(paxNotifs.body.data[0].type).toBe('complaint_resolved');
  });

  it('aggregates demand reports via cron & government endpoints, triggers route-subscription notifications, and stores device tokens', async () => {
    await seedPortalFixtures();

    const sub = await request(app)
      .post('/api/v1/route-subscriptions')
      .set('Authorization', 'Bearer pax-tok')
      .send({ routeId: 'route-7', isEnabled: true });
    expect(sub.status).toBe(200);

    const devRes = await request(app)
      .post('/api/v1/devices/token')
      .set('Authorization', 'Bearer pax-tok')
      .send({
        token: 'fcm-test-device-token-123456',
        platform: 'android',
        deviceId: 'android-emu-01',
        app: 'passenger',
      });
    expect(devRes.status).toBe(200);

    await request(app).post('/api/v1/counts').set('Authorization', 'Bearer chk-tok').send({
      busId: 'bus-thikana-2345',
      checkpointId: 'cp-mirpur-10',
      direction: 'up',
      sittingCount: 30,
      standingCount: 15,
      deviceLat: 23.8069,
      deviceLng: 90.3687,
    });

    const notifsAfterCount = await request(app)
      .get('/api/v1/notifications?unreadOnly=true')
      .set('Authorization', 'Bearer pax-tok');
    expect(notifsAfterCount.status).toBe(200);
    expect(
      notifsAfterCount.body.data.some((n: { type: string }) => n.type === 'bus_approaching')
    ).toBe(true);

    const readAll = await request(app)
      .post('/api/v1/notifications/read-all')
      .set('Authorization', 'Bearer pax-tok');
    expect(readAll.status).toBe(200);
    expect(readAll.body.data.modifiedCount).toBeGreaterThanOrEqual(1);

    const unauthCron = await request(app).get('/api/cron/aggregate-reports');
    expect(unauthCron.status).toBe(401);

    const cronRun = await request(app)
      .get('/api/cron/aggregate-reports')
      .set('Authorization', 'Bearer test-cron-secret-123456');
    expect(cronRun.status).toBe(200);
    expect(cronRun.body.data.aggregated).toHaveLength(5);

    const govDemand = await request(app)
      .get('/api/v1/government/reports/demand?period=weekly')
      .set('Authorization', 'Bearer gov-tok');
    expect(govDemand.status).toBe(200);
    expect(govDemand.body.data.source).toBe('snapshot');
    expect(govDemand.body.data.periodicDemand.length).toBeGreaterThan(0);

    const ownerDenied = await request(app)
      .get('/api/v1/government/overview')
      .set('Authorization', 'Bearer own1-tok');
    expect(ownerDenied.status).toBe(403);
  });
});
