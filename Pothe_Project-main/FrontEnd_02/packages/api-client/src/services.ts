import type {
  Bus,
  CheckerEntry,
  Checkpoint,
  Complaint,
  DemandMetric,
  EstimatedBus,
  NotificationItem,
  OperatorCompliance,
  Route,
  RouteAlertSubscription,
  User,
} from '@pothe/mock-data';
import { ApiError, apiRequest, getApiBaseUrl } from './http';

const OFFLINE_QUEUE_KEY = 'pothe_live_offline_counts_queue';

export interface CheckerAssignmentDto {
  assignmentId: string;
  checkerId: string;
  checkerName: string;
  routeId: string;
  checkpointId: string;
  checkpointName: string;
  checkpointNameBn: string;
  direction: 'up' | 'down' | 'both';
  shift: string;
  active: boolean;
  checkpointLocation?: { lat: number; lng: number; radiusMeters: number };
}

export interface QueuedCountPayload {
  clientEntryId: string;
  busId: string;
  licensePlate: string;
  company: string;
  companyBn: string;
  checkpointId: string;
  checkpointName: string;
  checkpointNameBn: string;
  direction: 'up' | 'down';
  sitting: number;
  standing: number;
  deviceLat: number;
  deviceLng: number;
  clientRecordedAt: string;
  timestamp: string;
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pothe-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const AuthApiService = {
  async syncSession(profile?: {
    name?: string;
    phone?: string;
    language?: 'en' | 'bn';
  }): Promise<User> {
    const { data } = await apiRequest<User>('/auth/session', {
      method: 'POST',
      body: JSON.stringify(profile ?? {}),
    });
    return data;
  },

  async getMe(): Promise<User> {
    const { data } = await apiRequest<User>('/users/me', { method: 'GET' });
    return data;
  },

  async updateMe(patch: {
    name?: string;
    phone?: string;
    email?: string;
    language?: 'en' | 'bn';
  }): Promise<User> {
    const { data } = await apiRequest<User>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    return data;
  },
};

export const BusApiService = {
  async getRoutes(params?: { q?: string; activeOnly?: boolean }): Promise<Route[]> {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.activeOnly !== undefined) qs.set('activeOnly', String(params.activeOnly));
    const query = qs.toString();
    const { data } = await apiRequest<Route[]>(`/routes${query ? `?${query}` : ''}`, {
      auth: false,
    });
    return data;
  },

  async getRouteById(routeId: string): Promise<Route> {
    const { data } = await apiRequest<Route>(`/routes/${encodeURIComponent(routeId)}`, {
      auth: false,
    });
    return data;
  },

  async getRouteCheckpoints(routeId: string): Promise<Checkpoint[]> {
    const { data } = await apiRequest<Checkpoint[]>(
      `/routes/${encodeURIComponent(routeId)}/checkpoints`,
      { auth: false }
    );
    return data;
  },

  async getBusesBehindPassenger(params: {
    routeId: string;
    checkpointId?: string;
    lat?: number;
    lng?: number;
    direction?: 'up' | 'down';
  }): Promise<{ mostLikely: EstimatedBus[]; lessLikely: EstimatedBus[] }> {
    const qs = new URLSearchParams({
      routeId: params.routeId,
      direction: params.direction ?? 'up',
    });
    if (params.checkpointId) {
      qs.set('checkpointId', params.checkpointId);
    } else if (params.lat !== undefined && params.lng !== undefined) {
      qs.set('lat', String(params.lat));
      qs.set('lng', String(params.lng));
    }
    const { data } = await apiRequest<{ mostLikely: EstimatedBus[]; lessLikely: EstimatedBus[] }>(
      `/discovery/buses-behind?${qs.toString()}`,
      { auth: false }
    );
    return data;
  },

  async getBusDetail(busId: string): Promise<{
    bus: Bus;
    estimatedPosition: {
      lastSeenCheckpoint: string;
      lastSeenCheckpointBn: string;
      lastSeenTimeAgo: string;
      sittingCount: number;
      standingCount: number;
      crowdStatus: 'low' | 'medium' | 'high';
    } | null;
    route: Route | null;
  }> {
    const { data } = await apiRequest<{
      bus: Bus;
      estimatedPosition: {
        lastSeenCheckpoint: string;
        lastSeenCheckpointBn: string;
        lastSeenTimeAgo: string;
        sittingCount: number;
        standingCount: number;
        crowdStatus: 'low' | 'medium' | 'high';
      } | null;
      route: Route | null;
    }>(`/buses/${encodeURIComponent(busId)}`, { auth: false });
    return data;
  },

  async getCheckerFeed(routeId?: string): Promise<CheckerEntry[]> {
    const qs = new URLSearchParams({ limit: '30' });
    if (routeId) qs.set('routeId', routeId);
    const { data } = await apiRequest<CheckerEntry[]>(`/counts?${qs.toString()}`, {
      auth: false,
    });
    return data;
  },
};

function readOfflineQueue(): QueuedCountPayload[] {
  try {
    const raw = globalThis.localStorage?.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(items: QueuedCountPayload[]): void {
  try {
    globalThis.localStorage?.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export const CheckerApiService = {
  async getMyAssignment(): Promise<CheckerAssignmentDto> {
    const { data } = await apiRequest<CheckerAssignmentDto>('/assignments/me');
    return data;
  },

  async getRegisteredBuses(): Promise<Bus[]> {
    const { data } = await apiRequest<Bus[]>('/buses?limit=50');
    return data;
  },

  async getEntries(): Promise<CheckerEntry[]> {
    const { data } = await apiRequest<CheckerEntry[]>('/counts?limit=50');
    return data;
  },

  async getEntryById(entryId: string): Promise<CheckerEntry> {
    const { data } = await apiRequest<CheckerEntry>(`/counts/${encodeURIComponent(entryId)}`);
    return data;
  },

  async submitCount(payload: {
    busId: string;
    licensePlate: string;
    company: string;
    companyBn: string;
    checkpointId: string;
    checkpointName: string;
    checkpointNameBn: string;
    direction?: 'up' | 'down';
    sitting: number;
    standing: number;
    deviceLat: number;
    deviceLng: number;
  }): Promise<{ entry: CheckerEntry; queuedOffline: boolean }> {
    const idempotencyKey = generateIdempotencyKey();
    try {
      const { data } = await apiRequest<CheckerEntry>('/counts', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          busId: payload.busId,
          checkpointId: payload.checkpointId,
          direction: payload.direction ?? 'up',
          sitting: payload.sitting,
          standing: payload.standing,
          deviceLat: payload.deviceLat,
          deviceLng: payload.deviceLng,
        }),
      });
      return { entry: data, queuedOffline: false };
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) {
        const now = new Date();
        const queuedItem: QueuedCountPayload = {
          clientEntryId: idempotencyKey,
          busId: payload.busId,
          licensePlate: payload.licensePlate,
          company: payload.company,
          companyBn: payload.companyBn,
          checkpointId: payload.checkpointId,
          checkpointName: payload.checkpointName,
          checkpointNameBn: payload.checkpointNameBn,
          direction: payload.direction ?? 'up',
          sitting: payload.sitting,
          standing: payload.standing,
          deviceLat: payload.deviceLat,
          deviceLng: payload.deviceLng,
          clientRecordedAt: now.toISOString(),
          timestamp: now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        };
        const current = readOfflineQueue();
        current.push(queuedItem);
        writeOfflineQueue(current);

        return {
          queuedOffline: true,
          entry: {
            id: idempotencyKey,
            busId: payload.busId,
            licensePlate: payload.licensePlate,
            company: payload.company,
            companyBn: payload.companyBn,
            checkpointId: payload.checkpointId,
            checkpointName: payload.checkpointName,
            checkpointNameBn: payload.checkpointNameBn,
            timestamp: queuedItem.timestamp,
            sittingCount: payload.sitting,
            standingCount: payload.standing,
            status: 'pending_sync',
            isLocked: false,
            secondsRemainingInGrace: 300,
          },
        };
      }
      throw err;
    }
  },

  async correctEntry(
    entryId: string,
    sitting: number,
    standing: number,
    reason: string
  ): Promise<CheckerEntry> {
    const { data } = await apiRequest<CheckerEntry>(`/counts/${encodeURIComponent(entryId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ sitting, standing, reason }),
    });
    return data;
  },

  async voidEntry(entryId: string, reason = 'Voided by checker'): Promise<CheckerEntry> {
    const { data } = await apiRequest<CheckerEntry>(
      `/counts/${encodeURIComponent(entryId)}/void`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
    return data;
  },

  getOfflineQueue(): QueuedCountPayload[] {
    return readOfflineQueue();
  },

  async syncOfflineQueue(): Promise<{
    syncedCount: number;
    failed: Array<{ clientEntryId: string; error: string }>;
  }> {
    const queue = readOfflineQueue();
    if (queue.length === 0) return { syncedCount: 0, failed: [] };

    const { data } = await apiRequest<{
      syncedCount: number;
      results: Array<{
        clientEntryId: string;
        status: 'synced' | 'failed';
        error?: string;
      }>;
    }>('/counts/sync', {
      method: 'POST',
      body: JSON.stringify({
        entries: queue.map((q) => ({
          clientEntryId: q.clientEntryId,
          busId: q.busId,
          checkpointId: q.checkpointId,
          direction: q.direction,
          sitting: q.sitting,
          standing: q.standing,
          deviceLat: q.deviceLat,
          deviceLng: q.deviceLng,
          clientRecordedAt: q.clientRecordedAt,
        })),
      }),
    });

    // Keep any entry the backend did not explicitly confirm as synced, so
    // nothing is silently discarded on partial failures.
    const results = data.results ?? [];
    const failed = results
      .filter((r) => r.status === 'failed')
      .map((r) => ({
        clientEntryId: r.clientEntryId,
        error: r.error || 'The server rejected this entry.',
      }));
    const syncedIds = new Set(
      results.filter((r) => r.status === 'synced').map((r) => r.clientEntryId)
    );
    writeOfflineQueue(queue.filter((q) => !syncedIds.has(q.clientEntryId)));

    return { syncedCount: data.syncedCount ?? syncedIds.size, failed };
  },
};

export const ComplaintApiService = {
  async getComplaints(statusFilter?: 'open' | 'in_review' | 'resolved'): Promise<Complaint[]> {
    const qs = new URLSearchParams({ limit: '50' });
    if (statusFilter) qs.set('status', statusFilter);
    const { data } = await apiRequest<Complaint[]>(`/complaints?${qs.toString()}`);
    return data;
  },

  async getComplaintById(id: string): Promise<Complaint> {
    const { data } = await apiRequest<Complaint>(`/complaints/${encodeURIComponent(id)}`);
    return data;
  },

  async submitComplaint(payload: {
    complaintAgainst: 'checker' | 'bus_staff' | 'bus';
    targetName: string;
    busId?: string;
    busLicensePlate?: string;
    checkpointId?: string;
    checkpointName?: string;
    category: string;
    categoryBn?: string;
    description: string;
    photoUrl?: string;
  }): Promise<Complaint> {
    const { data } = await apiRequest<Complaint>('/complaints', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data;
  },

  async updateComplaintStatus(
    id: string,
    status: 'in_review' | 'resolved',
    resolutionNote?: string
  ): Promise<Complaint> {
    const { data } = await apiRequest<Complaint>(
      `/complaints/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, resolutionNote }),
      }
    );
    return data;
  },
};

export const NotificationApiService = {
  async getNotifications(): Promise<NotificationItem[]> {
    const { data } = await apiRequest<NotificationItem[]>('/notifications?limit=30');
    return data;
  },

  async markAsRead(id: string): Promise<void> {
    await apiRequest(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
  },

  async markAllAsRead(): Promise<void> {
    await apiRequest('/notifications/read-all', { method: 'POST' });
  },

  async getRouteSubscriptions(): Promise<RouteAlertSubscription[]> {
    const { data } = await apiRequest<RouteAlertSubscription[]>('/route-subscriptions');
    return data;
  },

  async toggleSubscription(routeId: string, enabled: boolean): Promise<void> {
    if (enabled) {
      await apiRequest('/route-subscriptions', {
        method: 'POST',
        body: JSON.stringify({ routeId, isEnabled: true }),
      });
    } else {
      await apiRequest(`/route-subscriptions/${encodeURIComponent(routeId)}`, {
        method: 'DELETE',
      });
    }
  },
};

export interface GovOverviewResponse {
  kpis: {
    activeBusesTracked: number;
    totalRegisteredBuses: number;
    totalRecordedPassengers: number;
    networkCapacityLoadPercent: number;
    geofenceAuditRatePercent: number;
    flaggedAnomalies: number;
  };
  liveFeed: CheckerEntry[];
  bottlenecks: Array<{
    checkpointName: string;
    capacityPercent: number;
    avgStanding: number;
    severity: 'critical' | 'warning';
  }>;
}

export interface GovDemandResponse {
  period: string;
  source: string;
  periodicDemand: Array<{
    name: string;
    routeId: string;
    passengers: number;
    trips: number;
    congestionIndex: number;
    peakHour: string;
    complaintCount: number;
  }>;
  hourlyDemand: DemandMetric[];
}

export interface OwnerFleetResponse {
  kpis: {
    activeInOperation: number;
    totalFleet: number;
    dailyCommuters: number;
    avgUtilizationPercent: number;
    anomalyCount: number;
  };
  vehicles: Array<
    Bus & {
      latestStatus: {
        checkpointId: string;
        checkpointName: string;
        sittingCount: number;
        standingCount: number;
        crowdStatus: 'low' | 'medium' | 'high';
        anomaly: boolean;
        lastUpdatedAgo: string;
        recordedAt: string;
      } | null;
    }
  >;
}

export const AnalyticsApiService = {
  async getGovOverview(): Promise<GovOverviewResponse> {
    const { data } = await apiRequest<GovOverviewResponse>('/government/overview');
    return data;
  },

  async getGovDemand(
    period: 'weekly' | 'monthly' | 'six_monthly' | 'yearly'
  ): Promise<GovDemandResponse> {
    const { data } = await apiRequest<GovDemandResponse>(
      `/government/reports/demand?period=${encodeURIComponent(period)}`
    );
    return data;
  },

  async getGovOperators(): Promise<{
    operators: OperatorCompliance[];
    anomalies: CheckerEntry[];
  }> {
    const { data } = await apiRequest<{
      operators: OperatorCompliance[];
      anomalies: CheckerEntry[];
    }>('/government/operators');
    return data;
  },

  async getOwnerFleet(): Promise<OwnerFleetResponse> {
    const { data } = await apiRequest<OwnerFleetResponse>('/owner/fleet');
    return data;
  },

  async getOwnerBusDetail(busId: string): Promise<{
    bus: Bus;
    estimatedPosition: {
      lastSeenCheckpoint: string;
      lastSeenTimeAgo: string;
      sittingCount: number;
      standingCount: number;
      crowdStatus: 'low' | 'medium' | 'high';
    } | null;
    route: Route | null;
    entries: CheckerEntry[];
  }> {
    const { data } = await apiRequest<{
      bus: Bus;
      estimatedPosition: {
        lastSeenCheckpoint: string;
        lastSeenTimeAgo: string;
        sittingCount: number;
        standingCount: number;
        crowdStatus: 'low' | 'medium' | 'high';
      } | null;
      route: Route | null;
      entries: CheckerEntry[];
    }>(`/owner/buses/${encodeURIComponent(busId)}`);
    return data;
  },

  async getOwnerDemand(): Promise<{ hourlyDemand: DemandMetric[] }> {
    const { data } = await apiRequest<{ hourlyDemand: DemandMetric[] }>('/owner/demand');
    return data;
  },

  async getOwnerComplaints(): Promise<Complaint[]> {
    const { data } = await apiRequest<Complaint[]>('/owner/complaints?limit=50');
    return data;
  },

  getReportExportUrl(period = 'weekly'): string {
    return `${getApiBaseUrl()}/government/reports/export?format=csv&period=${encodeURIComponent(period)}`;
  },

  /**
   * Fetches the authenticated CSV export from the backend. The export route is
   * protected, so a plain URL download cannot include the Firebase bearer token.
   */
  async downloadGovReport(input: {
    type: 'demand' | 'complaints' | 'operators';
    period?: 'weekly' | 'monthly' | 'six_monthly' | 'yearly';
    format?: 'csv';
  }): Promise<{ content: string; filename: string }> {
    const params = new URLSearchParams({
      type: input.type,
      period: input.period ?? 'weekly',
      format: input.format ?? 'csv',
    });
    const { data } = await apiRequest<string>(
      `/government/reports/export?${params.toString()}`
    );
    return {
      content: data,
      filename: `pothe-${input.type}-report.csv`,
    };
  },
};
