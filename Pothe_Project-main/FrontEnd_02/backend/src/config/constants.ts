export const USER_ROLES = ['passenger', 'checker', 'bus_owner', 'government'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const COMPLAINT_STATUSES = ['open', 'in_review', 'resolved'] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const COMPLAINT_AGAINST = ['checker', 'bus_staff', 'bus'] as const;
export type ComplaintAgainst = (typeof COMPLAINT_AGAINST)[number];

export const COUNT_STATUSES = ['saved', 'corrected', 'voided', 'pending_sync'] as const;
export type CountStatus = (typeof COUNT_STATUSES)[number];

export const BUS_STATUSES = ['active', 'in_depot', 'maintenance'] as const;
export type BusStatus = (typeof BUS_STATUSES)[number];

export const PROBABILITY_TIERS = ['most_likely', 'less_likely'] as const;
export type ProbabilityTier = (typeof PROBABILITY_TIERS)[number];

export const CROWD_STATUSES = ['low', 'medium', 'high'] as const;
export type CrowdStatus = (typeof CROWD_STATUSES)[number];

export const DIRECTIONS = ['up', 'down'] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const TRAFFIC_LEVELS = ['light', 'moderate', 'heavy'] as const;
export type TrafficLevel = (typeof TRAFFIC_LEVELS)[number];

export const REPORT_PERIODS = ['weekly', 'monthly', 'six_monthly', 'yearly'] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

export const LANGUAGES = ['en', 'bn'] as const;
export type Language = (typeof LANGUAGES)[number];

export const DEVICE_PLATFORMS = ['android', 'web'] as const;
export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];

export const DEVICE_APPS = ['passenger', 'checker'] as const;
export type DeviceApp = (typeof DEVICE_APPS)[number];

export const NOTIFICATION_TYPES = [
  'bus_approaching',
  'complaint_resolved',
  'traffic_delay',
  'system_alert',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
