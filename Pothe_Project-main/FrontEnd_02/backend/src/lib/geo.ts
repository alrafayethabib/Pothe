import { AppError } from './errors';

const EARTH_RADIUS_METERS = 6371000;
const BARE_ID_REGEX = /^[A-Za-z0-9_-]{3,32}$/;

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

/**
 * Maps bare staff/portal IDs (no `@`) to `<id>@pothe.local` for Firebase Auth,
 * while lowercasing full email addresses as-is.
 */
export function normalizeLoginIdentifier(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }
  if (!BARE_ID_REGEX.test(trimmed)) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Identifier without @ must match ^[A-Za-z0-9_-]{3,32}$'
    );
  }
  return `${trimmed.toLowerCase()}@pothe.local`;
}

export function isValidHttpsPhotoUrl(urlString: string, allowedHosts: string[]): boolean {
  if (urlString.length > 2048) {
    return false;
  }
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:') {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    return allowedHosts.includes(hostname);
  } catch {
    return false;
  }
}

export function formatTimeAgo(date: Date, now: Date = new Date()): string {
  const diffSeconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} min ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} hr ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}
