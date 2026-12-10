# Pothe (পথে) — MongoDB Atlas Database Design & Operations Manual

Database: **MongoDB Atlas (`cluster0`)** accessed via **Mongoose + TypeScript** (`/backend/src/models/*`, `/backend/src/db/*`).  
Secrets are never stored in code or documentation; `MONGODB_URI` is injected strictly through environment variables.

---

## 1. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USERS ||--o{ BUSES : "owns (ownerId)"
    USERS ||--o{ CHECKER_ASSIGNMENTS : "assigned (checkerId)"
    USERS ||--o{ PASSENGER_COUNTS : "submits (checkerId)"
    USERS ||--o{ COMPLAINTS : "files (reporterId)"
    USERS ||--o{ DEVICE_TOKENS : "registers (userId)"
    USERS ||--o{ AUDIT_LOGS : "performs (actorUid)"
    USERS ||--o{ NOTIFICATIONS : "receives (userId)"
    USERS ||--o{ ROUTE_SUBSCRIPTIONS : "subscribes (userId)"

    ROUTES ||--o{ CHECKPOINTS : "contains (routeId)"
    ROUTES ||--o{ BUSES : "serves (routeId)"
    ROUTES ||--o{ CHECKER_ASSIGNMENTS : "scopes (routeId)"
    ROUTES ||--o{ PASSENGER_COUNTS : "tagged (routeId)"
    ROUTES ||--o{ DEMAND_AGGREGATES : "aggregated (routeId)"
    ROUTES ||--o{ ROUTE_SUBSCRIPTIONS : "targeted (routeId)"

    CHECKPOINTS ||--o{ CHECKER_ASSIGNMENTS : "stations (checkpointId)"
    CHECKPOINTS ||--o{ PASSENGER_COUNTS : "recorded_at (checkpointId)"
    CHECKPOINTS ||--o{ DEMAND_AGGREGATES : "bucketed_by (checkpointId)"

    BUSES ||--|| BUS_LATEST_STATUS : "1:1 hot telemetry (busId)"
    BUSES ||--o{ PASSENGER_COUNTS : "counted_on (busId)"
    BUSES ||--o{ COMPLAINTS : "targeted_by (busId)"

    PASSENGER_COUNTS }o--|| DEMAND_AGGREGATES : "rolled_up_by_cron"
```

---

## 2. Embed vs. Reference Decisions

| Relation | Strategy | Rationale |
|---|---|---|
| `routes` ↔ `checkpoints` | **Reference** (`checkpoints.routeId`) | Top-level `checkpoints` allows a native **`2dsphere` GeoJSON index** on `location` (`$near` nearest stop lookup by passenger GPS) and prevents route document write contention on count updates. |
| `buses` ↔ `busLatestStatus` | **Separate 1:1 Collection** (`busLatestStatus.busId` unique) | Separates static fleet metadata (`buses`) from high-frequency count upserts, giving passenger bus discovery a compact hot index (`routeId + direction + lastCheckpointOrder + recordedAt`). |
| `buses.capacity` | **Embedded Object** (`{ sitting, standing, total }`) | Bounded, small, and always read atomically alongside capacity validation (`>120%` anomaly / `>300%` rejection). |
| `users` ↔ `checkerAssignments` | **Reference** (`checkerId`) | Preserves shift validity history (`validFrom`/`validTo`, `active`) independently of user account documents. |
| `passengerCounts` snapshots | **Reference + Immutable Labels** | References `busId`, `routeId`, `checkpointId`, `checkerId` while storing immutable point-in-time `plate`, `company`, `checkpointName` so exports/histories require zero joins. |
| `complaints.timeline` | **Embedded Array** | Fixed 4-step workflow bound 1:1 to its parent complaint. |
| `demandAggregates.hourlyHistogram` | **Embedded Array (max 24 buckets)** | Enables single-read rendering of admin/owner hourly bar charts. |

---

## 3. Collection Reference, Schema Validation & Index Plan

Every collection enforces schema constraints in **Mongoose** AND at the **Atlas `$jsonSchema` level** (`src/db/validators.ts`, `validationLevel: 'strict'`, `validationAction: 'error'`). Indexes follow **ESR (Equality → Sort → Range)** with no redundant single-field left prefixes.

| Collection | Key Fields | Non-Redundant Indexes | Query Pattern Served |
|---|---|---|---|
| `users` | `firebaseUid`, `loginId`, `email`, `role`, `name`, `phone`, `company`, `status`, `warningCount` | `{ firebaseUid: 1 }` unique;<br>`{ loginId: 1 }` unique sparse;<br>`{ email: 1 }` unique sparse;<br>`{ role: 1, status: 1 }`;<br>`{ company: 1 }` sparse | Auth middleware UID lookup; staff ID collision check; admin user directory filtering |
| `routes` | `code`, `name`, `nameBn`, `origin`, `destination`, `distanceKm`, `durationMin`, `trafficLevel`, `isRecommended`, `isActive`, `checkpointIds` | `{ code: 1 }` unique;<br>`{ isActive: 1, isRecommended: -1, durationMin: 1 }` | Active route lookup & ranked destination search |
| `checkpoints` | `checkpointId`, `routeId`, `name`, `nameBn`, `order`, GeoJSON `Point` `location`, `radiusMeters`, `avgTravelMinFromPrev` | `{ checkpointId: 1 }` unique;<br>`{ routeId: 1, order: 1 }` unique;<br>`{ location: '2dsphere' }` | Ordered stops per route; `$near` GPS nearest-checkpoint discovery |
| `buses` | `code`, `plate`, `company`, `routeId`, `ownerId`, `capacity: { sitting, standing, total }`, `driverName`, `status` | `{ code: 1 }` unique;<br>`{ plate: 1 }` unique;<br>`{ routeId: 1, status: 1 }`;<br>`{ ownerId: 1, status: 1 }`;<br>`{ company: 1 }` | Duplicate plate guard; checker active route bus picker; owner fleet dashboard |
| `checkerAssignments` | `assignmentId`, `checkerId`, `routeId`, `checkpointId`, `direction`, `shift`, `active`, `validFrom`, `validTo` | `{ assignmentId: 1 }` unique;<br>`{ checkerId: 1, active: 1, validFrom: -1 }`;<br>`{ routeId: 1, checkpointId: 1, active: 1 }` | Active checker shift authorization on `POST /counts` |
| `passengerCounts` | `entryId`, `busId`, `routeId`, `checkpointId`, `checkerId`, `direction`, `tripId`, `sitting`, `standing`, `total`, `capacityPercent`, `anomaly`, `status`, `recordedAt`, GeoJSON `location`, `idempotencyKey` | `{ entryId: 1 }` unique;<br>`{ idempotencyKey: 1 }` unique sparse;<br>`{ checkpointId: 1, recordedAt: -1 }`;<br>`{ routeId: 1, direction: 1, recordedAt: -1 }`;<br>`{ busId: 1, recordedAt: -1 }`;<br>`{ ownerId: 1, recordedAt: -1 }`;<br>`{ checkerId: 1, recordedAt: -1 }`;<br>`{ anomaly: 1, recordedAt: -1 }` partial (`anomaly: true`);<br>`{ recordedAt: 1 }` **TTL 365d** | Retry deduplication; checkpoint time-range counts; route feed; owner/bus timelines; sparse anomaly audit; automatic 365-day expiration |
| `busLatestStatus` | `busId`, `plate`, `ownerId`, `routeId`, `direction`, `lastCheckpointId`, `lastCheckpointOrder`, `recordedAt`, `sitting`, `standing`, `total`, `crowdLevel`, `anomaly` | `{ busId: 1 }` unique;<br>`{ routeId: 1, direction: 1, lastCheckpointOrder: 1, recordedAt: -1 }`;<br>`{ ownerId: 1, recordedAt: -1 }` | Fast passenger discovery (buses behind passenger's stop) & owner live status |
| `demandAggregates` | `granularity` (`daily`/`weekly`/`monthly`/`six_monthly`/`yearly`), `periodKey`, `routeId`, `checkpointId`, `totalPassengers`, `tripCount`, `avgOccupancyPercent`, `peakHour`, `complaintCount`, `hourlyHistogram` | `{ granularity: 1, routeId: 1, checkpointId: 1, periodKey: -1 }` unique | Idempotent Vercel Cron upserts & instant 6-month / yearly government reports |
| `complaints` | `complaintId`, `reporterId`, `targetType` (`checker`/`bus`/`bus_staff`), `busId`, `plate`, `ownerId`, `routeId`, `category`, `message`, `photoUrl`, `status`, `resolutionNote`, `timeline` | `{ complaintId: 1 }` unique;<br>`{ status: 1, createdAt: -1 }`;<br>`{ ownerId: 1, status: 1, createdAt: -1 }`;<br>`{ reporterId: 1, createdAt: -1 }`;<br>`{ routeId: 1, category: 1 }` | Government status triage; owner scoped fleet complaints; passenger complaint tracker; per-route analytics |
| `deviceTokens` | `userId`, `token`, `platform`, `deviceId`, `app`, `lastSeenAt` | `{ token: 1 }` unique;<br>`{ userId: 1, deviceId: 1 }` | Push token storage & logout cleanup |
| `auditLogs` | `actorUid`, `actorRole`, `action`, `entityType`, `entityId`, `beforeSummary`, `afterSummary`, `reason`, `createdAt` | `{ entityType: 1, entityId: 1, createdAt: -1 }`;<br>`{ actorUid: 1, createdAt: -1 }`;<br>`{ createdAt: -1 }` | Immutable audit trail of post-grace edits, voids, anomalies, complaints & accounts |
| `notifications` *(Mod 11)* | `notificationId`, `userId`, `type`, `title`, `message`, `isUnread`, `routeId`, `complaintId` | `{ notificationId: 1 }` unique;<br>`{ userId: 1, createdAt: -1 }` | Paginated per-user notification feed |
| `routeSubscriptions` *(Mod 11)* | `userId`, `routeId`, `routeName`, `isEnabled` | `{ userId: 1, routeId: 1 }` unique | Subscribed route triggers on new checker counts |
| `idempotencyKeys`, `etaCache`, `rateLimits` | TTL operational caches | `{ key/cacheKey: 1 }` unique;<br>`{ expiresAt: 1 }` TTL (`0`) | 24h count deduplication, 15m Google Maps cache, stateless rate limiting |

---

## 4. Time-Series vs. Bucketing Strategy & Retention Policy

1. **Why `passengerCounts` uses Standard Collection + `demandAggregates` (not MongoDB Native Time-Series)**:
   - Native MongoDB Time-Series collections prohibit unique secondary indexes on non-time/meta fields such as `idempotencyKey` and impose mutation constraints during the 300-second checker correction/void window.
   - A standard ESR-indexed `passengerCounts` collection enforces strict unique `idempotencyKey` retries, in-place grace corrections (`auditLogs`), and `$jsonSchema` validation.
2. **Keeping 6-Month & Yearly Reports Fast**:
   - The Vercel Cron job (`/api/cron/aggregate-reports`) executes `runIdempotentDemandRollup()` (`src/db/aggregations.ts`), bulk-upserting `daily`, `weekly`, `monthly`, `six_monthly`, and `yearly` buckets into `demandAggregates`.
   - Admin dashboard reads hit a handful of compact precomputed documents instead of scanning hundreds of thousands of raw counts.
3. **Retention & Archival Policy**:
   - Raw `passengerCounts` documents carry a **365-day TTL index** (`expireAfterSeconds: 31536000` on `recordedAt`), capping Atlas M0 Free Tier (512 MB) growth while keeping a full year of granular audit history.
   - Multi-year trends persist permanently in `demandAggregates` (zero TTL). When scaling beyond M0, enable Atlas Online Archive or export >180-day raw counts to object storage before TTL expiration.

---

## 5. Serverless Pool Tuning & Tooling (`src/db/`)

- **Connection Pool (`src/db/connect.ts`)**: Global cache (`globalThis.__potheMongooseCache`) with `maxPoolSize: 5`, `minPoolSize: 0`, `maxIdleTimeMS: 10000`, `serverSelectionTimeoutMS: 5000`, `socketTimeoutMS: 20000`, `bufferCommands: false`, and `autoIndex: false` in production — protecting Atlas M0's 500-connection ceiling across concurrent Vercel cold starts.
- **CLI Commands**:
  - `npm run db:indexes` — Synchronizes all Mongoose indexes, applies Atlas `$jsonSchema` validators, and runs `.explain('executionStats')` assertions verifying zero `COLLSCAN` on key queries.
  - `npm run db:seed` — Seeds 2 routes, 10 GeoJSON checkpoints, 20 buses, 6 months (180 days) of realistic counts, complaints, and demand rollups. Includes `seedGuard.ts` refusing execution against `production` unless both `ALLOW_PROD_SEED=true` and `--force-prod-seed` are provided.

---

## 6. MongoDB Atlas `cluster0` Hardening Checklist

- [ ] **Dedicated Least-Privilege DB User**: Create `pothe_app` in **Atlas → Database Access** with `readWrite@pothe` ONLY (never `atlasAdmin` or `readWriteAnyDatabase`). Use a separate temporary user/role (`dbAdmin@pothe`) only when running `npm run db:indexes`.
- [ ] **Network Access (IP Allowlisting & Vercel Constraint)**:
  - Avoid `0.0.0.0/0` in production whenever possible.
  - **Vercel Limitation**: Vercel Hobby/Pro standard functions use dynamic ephemeral egress IPs, meaning strict IP allowlisting drops requests unless using **Vercel Pro + Static IPs / Secure Compute** or **Atlas PrivateLink / VPC Peering (M10+)**.
  - **Safest Workable Option**:
    - On **Vercel Pro / Atlas M10+**: Enable Vercel Static Egress IPs and allowlist ONLY those IPs in Atlas Network Access.
    - On **Vercel Hobby / Atlas M0 Free Tier**: Enforce TLS 1.2+ transport encryption (`mongodb+srv://`), strong 32+ char SCRAM-SHA-256 credentials, 90-day password rotation, Atlas `$jsonSchema` strict validation, and Firebase token authentication in front of every DB write.
- [ ] **Backups**: M0 Free Tier does not include automated continuous backups — schedule weekly `mongodump` exports to encrypted offline/cloud storage until upgrading to Atlas M10+ (enable Continuous Cloud Backup + Point-in-Time Recovery).
- [ ] **Monitoring & Alerts**: Configure Atlas alerts for:
  - **Connections > 80%** of M0 500-connection limit (`> 400`)
  - **Query Targeting: Scanned Objects / Returned > 100** (catches missing indexes / regressions)
  - **Logical Data Size > 400 MB** (80% of M0 512 MB limit)
  - **Replication / Primary Election** anomalies
