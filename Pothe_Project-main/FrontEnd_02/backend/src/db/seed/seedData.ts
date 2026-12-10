import {
  BusLatestStatusModel,
  BusModel,
  CheckerAssignmentModel,
  CheckpointModel,
  ComplaintModel,
  PassengerCountModel,
  RouteModel,
  UserModel,
} from '../../models';
import { runIdempotentDemandRollup } from '../aggregations';

export interface SeedDemoSummary {
  routes: number;
  checkpoints: number;
  buses: number;
  passengerCounts: number;
  complaints: number;
  rollups: Array<{ granularity: string; upsertedOrUpdated: number }>;
}

const ROUTE7_CHECKPOINTS = [
  {
    checkpointId: 'cp-mirpur-12',
    name: 'Mirpur 12',
    nameBn: 'মিরপুর ১২',
    order: 1,
    lat: 23.8278,
    lng: 90.3645,
    radiusMeters: 100,
    avgTravelMinFromPrev: 6,
  },
  {
    checkpointId: 'cp-mirpur-11',
    name: 'Mirpur 11',
    nameBn: 'মিরপুর ১১',
    order: 2,
    lat: 23.8189,
    lng: 90.3664,
    radiusMeters: 100,
    avgTravelMinFromPrev: 5,
  },
  {
    checkpointId: 'cp-mirpur-10',
    name: 'Mirpur 10',
    nameBn: 'মিরপুর ১০',
    order: 3,
    lat: 23.8069,
    lng: 90.3687,
    radiusMeters: 120,
    avgTravelMinFromPrev: 6,
  },
  {
    checkpointId: 'cp-kazipara',
    name: 'Kazipara',
    nameBn: 'কাজীপাড়া',
    order: 4,
    lat: 23.7972,
    lng: 90.3727,
    radiusMeters: 100,
    avgTravelMinFromPrev: 5,
  },
  {
    checkpointId: 'cp-farmgate',
    name: 'Farmgate',
    nameBn: 'ফার্মগেট',
    order: 5,
    lat: 23.7561,
    lng: 90.3872,
    radiusMeters: 150,
    avgTravelMinFromPrev: 9,
  },
  {
    checkpointId: 'cp-shahbag',
    name: 'Shahbag',
    nameBn: 'শাহবাগ',
    order: 6,
    lat: 23.7388,
    lng: 90.3956,
    radiusMeters: 120,
    avgTravelMinFromPrev: 6,
  },
  {
    checkpointId: 'cp-motijheel',
    name: 'Motijheel',
    nameBn: 'মতিঝিল',
    order: 7,
    lat: 23.733,
    lng: 90.4172,
    radiusMeters: 150,
    avgTravelMinFromPrev: 5,
  },
];

const ROUTE_BIKOLPO_CHECKPOINTS = [
  {
    checkpointId: 'cp-bik-mirpur-10',
    name: 'Mirpur 10 (Bikolpo)',
    nameBn: 'মিরপুর ১০',
    order: 1,
    lat: 23.8069,
    lng: 90.3687,
    radiusMeters: 120,
    avgTravelMinFromPrev: 6,
  },
  {
    checkpointId: 'cp-bik-khamarbari',
    name: 'Khamarbari',
    nameBn: 'খামারবাড়ি',
    order: 2,
    lat: 23.7595,
    lng: 90.3834,
    radiusMeters: 120,
    avgTravelMinFromPrev: 14,
  },
  {
    checkpointId: 'cp-bik-pressclub',
    name: 'Press Club',
    nameBn: 'প্রেস ক্লাব',
    order: 3,
    lat: 23.7296,
    lng: 90.4086,
    radiusMeters: 120,
    avgTravelMinFromPrev: 15,
  },
];

async function upsertSeedUser(user: {
  firebaseUid: string;
  loginId?: string;
  email: string;
  name: string;
  phone: string;
  role: 'government' | 'bus_owner' | 'checker' | 'passenger';
  company?: string;
}) {
  const orFilters: Array<Record<string, string>> = [
    { firebaseUid: user.firebaseUid },
    { email: user.email },
  ];
  if (user.loginId) {
    orFilters.push({ loginId: user.loginId });
  }

  await UserModel.updateOne(
    { $or: orFilters },
    {
      $set: {
        ...user,
        isVerified: true,
        status: 'active',
      },
    },
    { upsert: true }
  );
}

export async function seedDatabaseData(uids?: {
  govUid?: string;
  owner1Uid?: string;
  owner2Uid?: string;
  checkerUid?: string;
  passengerUid?: string;
}): Promise<SeedDemoSummary> {
  const govUid = uids?.govUid ?? 'seed-gov-1';
  const owner1Uid = uids?.owner1Uid ?? 'seed-owner-1';
  const owner2Uid = uids?.owner2Uid ?? 'seed-owner-2';
  const checkerUid = uids?.checkerUid ?? 'seed-chk-8801';
  const passengerUid = uids?.passengerUid ?? 'seed-pax-1';

  await Promise.all([
    upsertSeedUser({
      firebaseUid: govUid,
      loginId: 'dtca-001',
      email: 'planning@dtca.gov.bd',
      name: 'Dr. Shahabuddin Ahmed',
      phone: '+8801512345678',
      role: 'government',
    }),
    upsertSeedUser({
      firebaseUid: owner1Uid,
      loginId: 'owner-thikana',
      email: 'rafiqul@thikanabus.com',
      name: 'Al-Haj Rafiqul Islam',
      phone: '+8801912345678',
      role: 'bus_owner',
      company: 'Thikana Paribahan',
    }),
    upsertSeedUser({
      firebaseUid: owner2Uid,
      loginId: 'owner-bikolpo',
      email: 'ops@bikolpobus.com',
      name: 'Kamrul Hasan',
      phone: '+8801912999888',
      role: 'bus_owner',
      company: 'Bikolpo Paribahan',
    }),
    upsertSeedUser({
      firebaseUid: checkerUid,
      loginId: 'chk-8801',
      email: 'chk-8801@pothe.local',
      name: 'Rahim Uddin',
      phone: '+8801812345678',
      role: 'checker',
    }),
    upsertSeedUser({
      firebaseUid: passengerUid,
      email: 'ramim@example.com',
      name: 'Ramim Azad',
      phone: '+8801712345678',
      role: 'passenger',
    }),
  ]);

  await Promise.all([
    RouteModel.updateOne(
      { code: 'route-7' },
      {
        $set: {
          code: 'route-7',
          name: 'Route 7: Mirpur 12 to Motijheel',
          nameBn: 'রুট ৭: মিরপুর ১২ থেকে মতিঝিল',
          origin: 'Mirpur 10',
          originBn: 'মিরপুর ১০',
          destination: 'Motijheel',
          destinationBn: 'মতিঝিল',
          via: 'Farmgate, Shahbag',
          viaBn: 'ফার্মগেট, শাহবাগ',
          distanceKm: 14.2,
          durationMin: 42,
          trafficLevel: 'light',
          isRecommended: true,
          isActive: true,
          checkpointIds: ROUTE7_CHECKPOINTS.map((c) => c.checkpointId),
        },
      },
      { upsert: true }
    ),
    RouteModel.updateOne(
      { code: 'route-bikolpo' },
      {
        $set: {
          code: 'route-bikolpo',
          name: 'Bikolpo Paribahan',
          nameBn: 'বিকল্প পরিবহন',
          origin: 'Mirpur 10',
          originBn: 'মিরপুর ১০',
          destination: 'Motijheel',
          destinationBn: 'মতিঝিল',
          via: 'Khamarbari, Press Club',
          viaBn: 'খামারবাড়ি, প্রেস ক্লাব',
          distanceKm: 15.1,
          durationMin: 50,
          trafficLevel: 'moderate',
          isRecommended: false,
          isActive: true,
          checkpointIds: ROUTE_BIKOLPO_CHECKPOINTS.map((c) => c.checkpointId),
        },
      },
      { upsert: true }
    ),
  ]);

  const allCheckpoints = [
    ...ROUTE7_CHECKPOINTS.map((c) => ({ ...c, routeId: 'route-7' })),
    ...ROUTE_BIKOLPO_CHECKPOINTS.map((c) => ({ ...c, routeId: 'route-bikolpo' })),
  ];

  await CheckpointModel.bulkWrite(
    allCheckpoints.map((cp) => ({
      updateOne: {
        filter: { checkpointId: cp.checkpointId },
        update: {
          $set: {
            checkpointId: cp.checkpointId,
            routeId: cp.routeId,
            name: cp.name,
            nameBn: cp.nameBn,
            order: cp.order,
            location: { type: 'Point', coordinates: [cp.lng, cp.lat] },
            radiusMeters: cp.radiusMeters,
            avgTravelMinFromPrev: cp.avgTravelMinFromPrev,
          },
        },
        upsert: true,
      },
    }))
  );

  // Create 20 buses across the 2 routes and 2 owners
  const buses = Array.from({ length: 20 }, (_, i) => {
    const num = 2345 + i;
    const isRoute7 = i < 15;
    const isThikana = i < 12;
    const company = isThikana ? 'Thikana Paribahan' : 'Bikolpo Paribahan';
    const companyBn = isThikana ? 'ঠিকানা পরিবহন' : 'বিকল্প পরিবহন';
    return {
      code: `bus-${isThikana ? 'thikana' : 'bikolpo'}-${num}`,
      plate: `DM-${isThikana ? 11 : 14}-${num}`,
      company,
      companyBn,
      routeId: isRoute7 ? 'route-7' : 'route-bikolpo',
      ownerId: isThikana ? owner1Uid : owner2Uid,
      capacity: { sitting: 36, standing: 40, total: 76 },
      driverName: `Driver #${i + 1}`,
      status: i === 19 ? ('maintenance' as const) : ('active' as const),
    };
  });

  await BusModel.bulkWrite(
    buses.map((b) => ({
      updateOne: {
        filter: { code: b.code },
        update: { $set: b },
        upsert: true,
      },
    }))
  );

  await CheckerAssignmentModel.updateOne(
    { assignmentId: 'assign-seed-1' },
    {
      $set: {
        assignmentId: 'assign-seed-1',
        checkerId: checkerUid,
        checkerName: 'Rahim Uddin',
        routeId: 'route-7',
        checkpointId: 'cp-mirpur-10',
        checkpointName: 'Mirpur 10',
        checkpointNameBn: 'মিরপুর ১০',
        direction: 'both',
        shift: '6:00 AM – 2:00 PM (Morning)',
        active: true,
        validFrom: new Date(Date.now() - 30 * 86400000),
      },
    },
    { upsert: true }
  );

  // Seed ~6 months (179 full past days, strictly < now) of realistic passengerCounts deterministically
  const now = new Date();
  const countDocs = [];
  const sampleHours = [8, 9, 13, 18]; // morning rush, midday, evening rush

  for (let dayOffset = 179; dayOffset >= 1; dayOffset--) {
    const dayDate = new Date(now.getTime() - dayOffset * 86400000);
    // Insert 2 checkpoints/hour samples per day to span full 6-month trajectory quickly
    for (let hIdx = 0; hIdx < sampleHours.length; hIdx++) {
      const hour = sampleHours[hIdx];
      const bus = buses[(dayOffset + hIdx) % 15]; // Route 7 buses
      const cp = ROUTE7_CHECKPOINTS[(dayOffset + hIdx) % ROUTE7_CHECKPOINTS.length];

      const recordedAt = new Date(
        Date.UTC(dayDate.getUTCFullYear(), dayDate.getUTCMonth(), dayDate.getUTCDate(), hour, 15, 0)
      );

      const isRush = hour === 8 || hour === 18;
      const isOvercrowdedAnomaly = isRush && dayOffset % 15 === 0 && hIdx === 0;
      const sitting = isRush ? 36 : 24 + ((dayOffset + hIdx) % 10);
      const standing = isOvercrowdedAnomaly ? 60 : isRush ? 28 + (dayOffset % 10) : 6;
      const total = sitting + standing;
      const capacityPercent = Number(((total / bus.capacity.total) * 100).toFixed(1));
      const entryId = `seed-cnt-${dayOffset}-${hIdx}`;

      countDocs.push({
        entryId,
        busId: bus.code,
        plate: bus.plate,
        company: bus.company,
        companyBn: bus.companyBn,
        ownerId: bus.ownerId,
        routeId: bus.routeId,
        checkpointId: cp.checkpointId,
        checkpointName: cp.name,
        checkpointNameBn: cp.nameBn,
        checkerId: checkerUid,
        direction: 'up' as const,
        tripId: `${bus.code}_${recordedAt.toISOString().slice(0, 10)}_up`,
        sitting,
        standing,
        total,
        capacityPercent,
        anomaly: capacityPercent > 120,
        ...(capacityPercent > 120 ? { anomalyReason: 'Exceeded 120% capacity in peak hour' } : {}),
        status: 'saved' as const,
        recordedAt,
        graceExpiresAt: new Date(recordedAt.getTime() + 300000),
        location: { type: 'Point' as const, coordinates: [cp.lng, cp.lat] as [number, number] },
        distanceMeters: 15,
        geofenceVerified: true,
        idempotencyKey: `seed-idem-${dayOffset}-${hIdx}`,
      });
    }
  }

  await PassengerCountModel.bulkWrite(
    countDocs.map((c) => ({
      updateOne: {
        filter: { entryId: c.entryId },
        update: { $set: c },
        upsert: true,
      },
    }))
  );

  // Upsert busLatestStatus for active Route 7 buses (for immediate discovery queries)
  await BusLatestStatusModel.bulkWrite(
    buses.slice(0, 5).map((bus, idx) => {
      const cp = ROUTE7_CHECKPOINTS[idx % 4];
      const rec = new Date(now.getTime() - (idx + 2) * 60000);
      return {
        updateOne: {
          filter: { busId: bus.code },
          update: {
            $set: {
              busId: bus.code,
              plate: bus.plate,
              company: bus.company,
              companyBn: bus.companyBn,
              ownerId: bus.ownerId,
              routeId: bus.routeId,
              direction: 'up' as const,
              lastCheckpointId: cp.checkpointId,
              lastCheckpointName: cp.name,
              lastCheckpointNameBn: cp.nameBn,
              lastCheckpointOrder: cp.order,
              lastEntryId: `seed-cnt-1-${idx % 4}`,
              recordedAt: rec,
              sitting: 28 + idx,
              standing: 10 + idx * 2,
              total: 38 + idx * 3,
              sittingCapacity: bus.capacity.sitting,
              standingCapacity: bus.capacity.standing,
              crowdLevel: idx > 2 ? ('high' as const) : ('medium' as const),
              anomaly: false,
            },
          },
          upsert: true,
        },
      };
    })
  );

  const seedComplaints = [
    {
      complaintId: 'C-1042',
      reporterId: passengerUid,
      targetType: 'checker' as const,
      targetId: checkerUid,
      targetName: 'Checker at Farmgate Checkpoint',
      routeId: 'route-7',
      checkpointId: 'cp-farmgate',
      checkpointName: 'Farmgate Checkpoint',
      category: 'Checker Misbehavior',
      categoryBn: 'চেকারের অসদাচরণ',
      message: 'Checker provided inaccurate crowd estimate during rush hour.',
      status: 'resolved' as const,
      resolutionNote: 'Supervisor verified logs and issued warning.',
      timeline: [
        { title: 'Submitted', time: 'Nov 06, 09:30 AM', isCompleted: true },
        { title: 'Forwarded to Bus Owner / Admin', time: 'Nov 06, 11:15 AM', isCompleted: true },
        { title: 'In Review', time: 'Nov 06, 02:00 PM', isCompleted: true },
        { title: 'Resolved', time: 'Nov 07, 10:00 AM', isCompleted: true },
      ],
    },
    {
      complaintId: 'C-1039',
      reporterId: passengerUid,
      targetType: 'bus_staff' as const,
      targetName: 'Thikana Paribahan Conductor',
      busId: buses[0].code,
      plate: buses[0].plate,
      ownerId: owner1Uid,
      company: 'Thikana Paribahan',
      routeId: 'route-7',
      checkpointId: 'cp-mirpur-10',
      checkpointName: 'Mirpur 10 Checkpoint',
      category: 'Overcharging',
      categoryBn: 'অতিরিক্ত ভাড়া আদায়',
      message: 'Conductor demanded 40 BDT instead of regulated 25 BDT fare.',
      status: 'in_review' as const,
      timeline: [
        { title: 'Submitted', time: 'Nov 04, 08:15 AM', isCompleted: true },
        { title: 'Forwarded to Bus Owner / Admin', time: 'Nov 04, 10:00 AM', isCompleted: true },
        { title: 'In Review', time: 'Nov 04, 01:30 PM', isCompleted: true },
        { title: 'Resolved', time: 'Pending', isCompleted: false },
      ],
    },
    {
      complaintId: 'C-1035',
      reporterId: passengerUid,
      targetType: 'bus' as const,
      targetName: 'Bikolpo Paribahan',
      busId: buses[15].code,
      plate: buses[15].plate,
      ownerId: owner2Uid,
      company: 'Bikolpo Paribahan',
      routeId: 'route-bikolpo',
      checkpointId: 'cp-bik-khamarbari',
      checkpointName: 'Khamarbari Checkpoint',
      category: 'Reckless Driving',
      categoryBn: 'বেপরোয়া ড্রাইভিং',
      message: 'Bus overtook dangerously near Khamarbari.',
      status: 'open' as const,
      timeline: [
        { title: 'Submitted', time: 'Nov 10, 05:00 PM', isCompleted: true },
        { title: 'Forwarded to Bus Owner / Admin', time: 'Pending', isCompleted: false },
        { title: 'In Review', time: 'Pending', isCompleted: false },
        { title: 'Resolved', time: 'Pending', isCompleted: false },
      ],
    },
  ];

  await ComplaintModel.bulkWrite(
    seedComplaints.map((c) => ({
      updateOne: {
        filter: { complaintId: c.complaintId },
        update: { $set: c },
        upsert: true,
      },
    }))
  );

  const rollups = await runIdempotentDemandRollup(now);

  return {
    routes: 2,
    checkpoints: allCheckpoints.length,
    buses: buses.length,
    passengerCounts: countDocs.length,
    complaints: seedComplaints.length,
    rollups,
  };
}
