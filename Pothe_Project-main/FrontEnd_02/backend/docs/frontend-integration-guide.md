# Frontend Integration Guide (`mock-data` → Live Backend API)

This guide documents all canonical type changes already applied to the frontend repo and exactly what to swap when replacing the mock services in `packages/mock-data` with live HTTP calls to `/api/v1`.

---

## 1. Canonical Naming Renames Applied to Frontends

To eliminate role/status drift between the frontends and backend:

| File | Previous | Canonical Value Applied |
|---|---|---|
| `packages/mock-data/src/types.ts` | `UserRole = 'passenger' \| 'checker' \| 'owner' \| 'gov' \| 'admin'` | `UserRole = 'passenger' \| 'checker' \| 'bus_owner' \| 'government'` |
| `packages/mock-data/src/types.ts` | — | Added `anomaly?: boolean` and `anomalyReason?: string` on `CheckerEntry` |
| `packages/mock-data/src/services/authService.ts` | `DEMO_USERS.owner` (`role: 'owner'`), `DEMO_USERS.gov` (`role: 'gov'`) | `DEMO_USERS.bus_owner` (`role: 'bus_owner'`), `DEMO_USERS.government` (`role: 'government'`) |
| `web/admin-portal/src/context/AuthContext.tsx` | `'gov' \| 'owner'`, `DEMO_USERS.gov` | `'government' \| 'bus_owner'`, `DEMO_USERS.government` |
| `web/admin-portal/src/App.tsx` | `allowedRole="gov"`, `allowedRole="owner"` | `allowedRole="government"`, `allowedRole="bus_owner"` |
| `web/admin-portal/src/components/AdminLayout.tsx` | `role === 'gov'`, `switchRole('gov' \| 'owner')` | `role === 'government'`, `switchRole('government' \| 'bus_owner')` |
| `web/admin-portal/src/screens/LoginScreen.tsx` | `useState<'gov' \| 'owner'>('gov')` | `useState<'government' \| 'bus_owner'>('government')` |

Complaint status remains `'open' | 'in_review' | 'resolved'` everywhere.

---

## 2. Authentication Swap (Firebase Client SDK + `POST /api/v1/auth/session`)

1. Install `firebase` in `apps/passenger-app`, `apps/checker-app`, and `web/admin-portal`.
2. Add an API client helper (`apiClient.ts`) using `import.meta.env.VITE_API_BASE_URL` that attaches `Authorization: Bearer ${await firebaseAuth.currentUser?.getIdToken()}` on every request and unwraps `{ success, data, meta }` (throwing structured `{ code, message }` when `success === false`).
3. **Web Portal & Checker ID Mapping**: Before calling `signInWithEmailAndPassword(auth, email, password)`, normalize the identifier:
   - If input contains `@`, lowercase it.
   - Otherwise validate `^[A-Za-z0-9_-]{3,32}$` and transform to `${input.trim().toLowerCase()}@pothe.local`.
4. After Firebase sign-in (and after passenger OTP sign-in), call `POST /api/v1/auth/session` to auto-provision the passenger profile (if first login) and receive the canonical `User` object + `role`.

---

## 3. Mock Service Layer → REST API Endpoint Mapping

| Mock Method (`packages/mock-data`) | Backend Endpoint | Notes / Differences |
|---|---|---|
| `MockBusService.getRoutes()` | `GET /api/v1/routes` | Response envelope is `{ data: Route[], meta: { pagination } }` |
| `MockBusService.getRouteById(id)` | `GET /api/v1/routes/:routeId` | Matches `Route` shape |
| `MockBusService.getBusesBehindPassenger(routeId, stopId)` | `GET /api/v1/discovery/buses-behind?routeId=...&checkpointId=...&direction=up` | Also supports `lat` & `lng` instead of `checkpointId` |
| `MockBusService.getBusDetail(busId)` | `GET /api/v1/buses/:busId` | Returns `{ bus, estimatedPosition, route }` |
| `MockBusService.getRouteCheckpoints(routeId)` | `GET /api/v1/routes/:routeId/checkpoints` | Returns ordered `Checkpoint[]` |
| `MockBusService.getCheckerFeed(routeId)` | `GET /api/v1/counts?routeId=...` | Excludes voided counts automatically for passengers |
| `MockCheckerService.getRegisteredBuses(routeId)` | `GET /api/v1/buses` | Automatically filtered to checker's active assigned route |
| `MockCheckerService.submitCount(payload)` | `POST /api/v1/counts` | Send real GPS `deviceLat`, `deviceLng`, `direction`, and `Idempotency-Key` header (UUID per count action) |
| `MockCheckerService.getEntries()` | `GET /api/v1/counts` | Returns checker's own submissions with live `secondsRemainingInGrace` |
| `MockCheckerService.getEntryById(id)` | `GET /api/v1/counts/:entryId` | — |
| `MockCheckerService.correctEntry(id, sit, stand, reason)` | `PATCH /api/v1/counts/:entryId` | Enforces 300s grace window (`403 GRACE_WINDOW_EXPIRED` if expired) |
| `MockCheckerService.voidEntry(id)` | `POST /api/v1/counts/:entryId/void` | Body `{ reason }` |
| `MockCheckerService.syncOfflineQueue()` | `POST /api/v1/counts/sync` | Send `{ entries: [{ ...count, clientEntryId, clientRecordedAt }] }` |
| `MockComplaintService.getComplaints(filter)` | `GET /api/v1/complaints?status=...` | Scoped automatically by role (`passenger`, `bus_owner`, `government`) |
| `MockComplaintService.getComplaintById(id)` | `GET /api/v1/complaints/:id` | `reporterId` stripped from `bus_owner` responses |
| `MockComplaintService.submitComplaint(data)` | `POST /api/v1/complaints` | Requires verified `passenger` token (guest blocked). Leave `photoUrl` `undefined`/`null` until Firebase Storage upload is wired |
| `MockComplaintService.resolveComplaint(id, note)` | `PATCH /api/v1/complaints/:id/status` | Body `{ status: 'in_review' \| 'resolved', resolutionNote }` |
| `MockAnalyticsService.getHourlyDemand()` | `GET /api/v1/government/reports/demand?period=weekly` or `GET /api/v1/owner/demand` | Returns `{ periodicDemand, hourlyDemand }` |
| `MockAnalyticsService.getOperatorCompliance()` | `GET /api/v1/government/operators` | Returns `{ operators, anomalies }` |
| `MockAnalyticsService.getPeriodicDemand(period)` | `GET /api/v1/government/reports/demand?period=...` | Supported: `weekly`, `monthly`, `six_monthly`, `yearly` |
| `MockNotificationService.getNotifications()` | `GET /api/v1/notifications` | Module 11 |
| `MockNotificationService.markAllAsRead()` | `POST /api/v1/notifications/read-all` | Plus `PATCH /api/v1/notifications/:id/read` |
| `MockNotificationService.getRouteSubscriptions()` | `GET /api/v1/route-subscriptions` | Module 11 |
| `MockNotificationService.toggleSubscription(routeId, enabled)` | `POST /api/v1/route-subscriptions` or `DELETE /api/v1/route-subscriptions/:routeId` | Module 11 |

### Additional Backend Endpoints Available for Frontends
- **Device Tokens (Module 10)**: Call `POST /api/v1/devices/token` on login (`{ token, platform: 'android' | 'web', deviceId, app }`) and `DELETE /api/v1/devices/token` on logout.
- **Government Overview & Audits**: `GET /api/v1/government/overview`, `GET /api/v1/government/reports/complaints`, `GET /api/v1/government/audit-logs`, `GET /api/v1/government/reports/export?format=csv`.
- **Owner Fleet**: `GET /api/v1/owner/fleet`, `GET /api/v1/owner/buses/:busId`, `GET /api/v1/owner/complaints`.

---

## 4. Direct Fixture Imports to Replace in Screens

Several screens currently import fixture arrays directly instead of calling service methods. Replace these imports with React state + `useEffect` calls to the service layer:

- **Passenger App**:
  - `P05_HomeDestinationSearchScreen.tsx` (`mockEstimatedBuses`) → `discoveryService.getBusesBehindPassenger(...)`
  - `P06_RouteResultsScreen.tsx` (`mockRoutes`) → `busService.getRoutes(...)`
  - `P07_BusesBehindMeScreen.tsx` (`mockEstimatedBuses`) → `discoveryService.getBusesBehindPassenger(...)`
  - `P08_BusDetailScreen.tsx` (`mockBuses`, `mockEstimatedBuses`) → `busService.getBusDetail(busId)`
  - `P10_CheckerCountsFeedScreen.tsx` (`mockCheckerEntries`) → `busService.getCheckerFeed(routeId)`
  - `P12_MyComplaintsTrackingScreen.tsx` (`mockComplaints`) → `complaintService.getComplaints(...)`
  - `P13_NotificationsAlertsScreen.tsx` (`mockNotifications`, `mockRouteSubscriptions`) → `notificationService.getNotifications()` & `getRouteSubscriptions()`
- **Checker App**:
  - `C02_ShiftDashboardScreen.tsx`, `C07_EntryHistoryScreen.tsx` (`mockCheckerEntries`) → `checkerService.getEntries()`
  - `C03_SelectBusIdScreen.tsx`, `C04_EnterPassengerCountsScreen.tsx` (`mockBuses`) → `checkerService.getRegisteredBuses(...)` and `GET /api/v1/assignments/me`
- **Admin Portal**:
  - `GovOverviewScreen.tsx`, `GovDemandAnalyticsScreen.tsx`, `GovOperatorMonitoringScreen.tsx`, `GovComplaintsScreen.tsx` → `GET /api/v1/government/*` and `GET /api/v1/complaints`
  - `OwnerFleetScreen.tsx`, `OwnerBusDetailScreen.tsx`, `OwnerDemandTrendsScreen.tsx`, `OwnerComplaintsScreen.tsx` → `GET /api/v1/owner/*` and `PATCH /api/v1/complaints/:id/status`
  - `LiveFleetMap.tsx` (`mockRoutes`, `mockEstimatedBuses`) → `GET /api/v1/routes` & `GET /api/v1/discovery/buses-behind`

---

## 5. Complaint Photo Upload Note (Firebase Storage Planned)

`POST /api/v1/complaints` rejects `data:image/...` base64 payloads and only accepts `https://` URLs (`<= 2048` chars) hosted on `ALLOWED_PHOTO_HOSTS` (`firebasestorage.googleapis.com`, `storage.googleapis.com`).
- Leave `photoUrl` as `undefined` / `null` until Firebase Storage is enabled.
- When Firebase Storage is wired later: upload the compressed image directly from the Android app to Firebase Storage, get the `getDownloadURL()` HTTPS link, and pass it as `photoUrl`.
